/**
 * 游戏核心流程与状态机模块：
 * 负责点击选中/消除、三档难度曲线、倒计时、连击计分、提示/重排/炸弹/暂停、
 * 死局自动重排、第 10 关自动平移模式、关卡推进、失败与最高分记录。
 */
(function (root, factory) {
  let Config, Pathfinder, Board;
  if (typeof module === 'object' && module.exports) {
    Config = require('./config.js');
    Pathfinder = require('./pathfinder.js');
    Board = require('./board.js');
    module.exports = factory(Config, Pathfinder, Board);
  } else {
    root.LLK = root.LLK || {};
    Config = root.LLK.Config;
    Pathfinder = root.LLK.Pathfinder;
    Board = root.LLK.Board;
    root.LLK.Game = factory(Config, Pathfinder, Board);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function (Config, Pathfinder, Board) {
  const {
    GAME_CONFIG,
    getDifficultyConfig,
    getDifficultyItems,
    getDifficultyScoring,
    getHighScoreStorageKey,
    getProfileStorageKey,
    getLevelDefinition,
    calculateStarRating,
    isRecoveryLevel,
    getLevelBoardShape,
    getLevelParams,
    getLevelShiftDirection,
    calculateMatchScore,
  } = Config;

  class GameController {
    constructor({
      config = GAME_CONFIG,
      storage = null,
      nowFn = () => Date.now(),
      rng = Math.random,
      callbacks = {},
    } = {}) {
      this.config = config;
      this.storage = storage || this._resolveStorage();
      this.nowFn = nowFn;
      this.rng = rng;
      this.cb = callbacks;

      this.iconEntries = [];
      this.grid = [];
      this.rows = config.board.defaultRows;
      this.cols = config.board.defaultCols;

      this.state = 'idle'; // 'idle' | 'playing' | 'paused' | 'cleared' | 'failed'
      this.difficultyId = this._loadString(
        config.storage.difficultyKey,
        config.defaultDifficulty
      );
      // 校验持久化难度 ID 合法性
      this.difficultyId = getDifficultyConfig(this.difficultyId, config).id;

      this.level = 1;
      this.currentIconKinds = 12;
      this.currentShape = null;
      this.score = 0;
      this.levelStartScore = 0;
      const initialProfile = this._loadProfile(this.difficultyId);
      this.highScore = initialProfile.bestScore;
      this.unlockedLevel = initialProfile.unlockedLevel;
      this.clearedLevels = initialProfile.clearedLevels;
      this.levelStars = initialProfile.levelStars;

      this.shiftModeEnabled = this._loadBool(
        config.storage.shiftKey,
        config.levels.shiftModeEnabled
      );
      this.shiftDirection = null;
      this.autoShiftNotified = false;

      this.levelInitialTime = config.timing.baseTimeSeconds;
      this.timeLeft = this.levelInitialTime;
      this.elapsedSeconds = 0;
      this.lastTickAt = 0;
      this.lastWarningSec = -1;
      this.timerId = null;

      this.selected = null;
      this.activeHint = null;
      this.hintTimerId = null;
      this.isAnimating = false;

      this.comboCount = 0;
      this.lastMatchTime = 0;
      this.maxComboChainThisLevel = 0;

      // 狂热连击（Fever）状态
      this.feverTimeLeft = 0;
      this.feverTriggersThisLevel = 0;
      this._emit('onFeverChange', false);

      // 巴沙鱼专属：本关幸运图案 & 回血局状态
      this.luckyIconId = null;
      this.luckyHitsThisLevel = 0;
      this.isRecoveryLevel = false;

      // 隐藏开发者彩蛋特权状态（默认全部关闭，对普通玩家零影响）
      this.cheats = {
        freezeTime: false,
        xrayHint: false,
        infiniteItems: false,
      };
      this.autoSolving = false;
      this._autoSolveTimerId = null;

      this.items = getDifficultyItems(this.difficultyId, config);
    }

    _resolveStorage() {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage;
        }
      } catch (_err) {
        // 隐私模式禁用 localStorage 时降级
      }
      return null;
    }

    _loadString(key, fallback) {
      if (!this.storage) return fallback;
      try {
        const raw = this.storage.getItem(key);
        return raw !== null ? raw : fallback;
      } catch (_err) {
        return fallback;
      }
    }

    _loadNumber(key, fallback) {
      if (!this.storage) return fallback;
      try {
        const raw = this.storage.getItem(key);
        const num = Number(raw);
        return Number.isFinite(num) && num >= 0 ? num : fallback;
      } catch (_err) {
        return fallback;
      }
    }

    _loadBool(key, fallback) {
      if (!this.storage) return fallback;
      try {
        const raw = this.storage.getItem(key);
        if (raw === null) return fallback;
        return raw === 'true';
      } catch (_err) {
        return fallback;
      }
    }

    _saveStorage(key, value) {
      if (!this.storage) return;
      try {
        this.storage.setItem(key, String(value));
      } catch (_err) {
        // 忽略存储异常
      }
    }

    _emit(name, payload) {
      if (this.cb && typeof this.cb[name] === 'function') {
        return this.cb[name](payload);
      }
      return undefined;
    }

    setShiftModeEnabled(enabled) {
      this.shiftModeEnabled = Boolean(enabled);
      this._saveStorage(this.config.storage.shiftKey, this.shiftModeEnabled);
      this.shiftDirection = getLevelShiftDirection(
        this.level,
        this.shiftModeEnabled,
        this.config
      );
      this._emitState();
    }

    _loadHighScoreForDifficulty(difficultyId) {
      const key = getHighScoreStorageKey(difficultyId, this.config);
      return this._loadNumber(key, 0);
    }

    /**
     * 读取指定难度的长期档案（最高分、最高解锁关、已通关列表、每关最高星级），兼容旧版数据并兜底防异常。
     */
    _loadProfile(difficultyId) {
      const diffId = getDifficultyConfig(difficultyId, this.config).id;
      const totalLevels = (this.config.levels && this.config.levels.totalLevels) || 50;
      const legacyBest = this._loadHighScoreForDifficulty(diffId);
      const fallback = {
        version: 2,
        bestScore: legacyBest,
        unlockedLevel: 1,
        clearedLevels: [],
        levelStars: {},
      };
      if (!this.storage) return fallback;
      try {
        const key = getProfileStorageKey(diffId, this.config);
        const raw = this.storage.getItem(key);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return fallback;

        const bestScore = Math.max(
          legacyBest,
          Number.isFinite(Number(parsed.bestScore)) && Number(parsed.bestScore) >= 0
            ? Math.floor(Number(parsed.bestScore))
            : 0
        );
        const clearedSet = new Set();
        if (Array.isArray(parsed.clearedLevels)) {
          for (const lv of parsed.clearedLevels) {
            const n = Math.floor(Number(lv));
            if (Number.isInteger(n) && n >= 1) clearedSet.add(n);
          }
        }
        const levelStars = {};
        if (parsed.levelStars && typeof parsed.levelStars === 'object') {
          for (const [k, v] of Object.entries(parsed.levelStars)) {
            const lv = Math.floor(Number(k));
            const st = Math.floor(Number(v));
            if (Number.isInteger(lv) && lv >= 1 && Number.isInteger(st) && st >= 1) {
              levelStars[String(lv)] = Math.min(3, st);
              clearedSet.add(lv);
            }
          }
        }
        // 兼容旧版 clearedLevels（无 levelStars 时补记至少 1 星）
        for (const lv of clearedSet) {
          if (!levelStars[String(lv)]) {
            levelStars[String(lv)] = 1;
          }
        }
        const clearedLevels = Array.from(clearedSet).sort((a, b) => a - b);
        const maxFromCleared = clearedLevels.length > 0
          ? Math.min(totalLevels, clearedLevels[clearedLevels.length - 1] + 1)
          : 1;
        const rawUnlocked = Math.floor(Number(parsed.unlockedLevel));
        const unlockedLevel = Math.min(
          totalLevels,
          Math.max(
            1,
            maxFromCleared,
            Number.isInteger(rawUnlocked) && rawUnlocked >= 1 ? rawUnlocked : 1
          )
        );
        return { version: 2, bestScore, unlockedLevel, clearedLevels, levelStars };
      } catch (_err) {
        return fallback;
      }
    }

    _saveProfile(difficultyId = this.difficultyId) {
      const diffId = getDifficultyConfig(difficultyId, this.config).id;
      const profileKey = getProfileStorageKey(diffId, this.config);
      const scoreKey = getHighScoreStorageKey(diffId, this.config);
      const payload = {
        version: 2,
        bestScore: this.highScore,
        unlockedLevel: this.unlockedLevel,
        clearedLevels: this.clearedLevels.slice(),
        levelStars: { ...this.levelStars },
      };
      this._saveStorage(scoreKey, this.highScore);
      try {
        this._saveStorage(profileKey, JSON.stringify(payload));
      } catch (_err) {
        // 忽略序列化异常
      }
    }

    _syncProfileForCurrentDifficulty() {
      const profile = this._loadProfile(this.difficultyId);
      this.highScore = profile.bestScore;
      this.unlockedLevel = profile.unlockedLevel;
      this.clearedLevels = profile.clearedLevels;
      this.levelStars = profile.levelStars;
    }

    _getSessionKey(difficultyId = this.difficultyId) {
      const base = (this.config.storage && this.config.storage.sessionKey) || 'llk_session_v1';
      const diffId = getDifficultyConfig(difficultyId, this.config).id;
      return `${base}_${diffId}`;
    }

    /**
     * 静默保存当前进行中对局到 localStorage（按难度独立保存，同时兼容旧通用键）。
     */
    saveSession({ isNextLevelStart = false, nextLevel = null } = {}) {
      if (!this.storage) return false;
      const diffSessionKey = this._getSessionKey(this.difficultyId);
      const legacyKey = (this.config.storage && this.config.storage.sessionKey) || 'llk_session_v1';
      try {
        let payload = null;
        if (isNextLevelStart) {
          payload = {
            version: 1,
            difficulty: this.difficultyId,
            level: Math.max(1, Number(nextLevel) || this.level + 1),
            score: Math.max(0, Math.floor(this.score)),
            isNextLevelStart: true,
            savedAt: this.nowFn(),
          };
        } else {
          if (this.state !== 'playing' && this.state !== 'paused') return false;
          if (!Array.isArray(this.grid) || this.grid.length !== this.rows + 2) return false;
          if (Board.countRemaining(this.grid) <= 0 || this.timeLeft <= 0) return false;

          payload = {
            version: 1,
            difficulty: this.difficultyId,
            level: this.level,
            score: Math.max(0, Math.floor(this.score)),
            levelStartScore: Math.max(0, Math.floor(this.levelStartScore)),
            remainingTime: Number(this.timeLeft.toFixed(2)),
            elapsedSeconds: Number(this.elapsedSeconds.toFixed(2)),
            items: {
              hint: Math.max(0, Math.floor(this.items.hint)),
              shuffle: Math.max(0, Math.floor(this.items.shuffle)),
              bomb: Math.max(0, Math.floor(this.items.bomb)),
            },
            grid: this.grid.map((row) => row.slice()),
            luckyIconId: this.luckyIconId,
            maxComboChainThisLevel: this.maxComboChainThisLevel,
            feverTriggersThisLevel: this.feverTriggersThisLevel,
            luckyHitsThisLevel: this.luckyHitsThisLevel,
            isNextLevelStart: false,
            savedAt: this.nowFn(),
          };
        }
        const json = JSON.stringify(payload);
        this.storage.setItem(diffSessionKey, json);
        this.storage.setItem(legacyKey, json);
        return true;
      } catch (_err) {
        return false;
      }
    }

    _clearSession(difficultyId = this.difficultyId) {
      if (!this.storage) return;
      const diffSessionKey = this._getSessionKey(difficultyId);
      const legacyKey = (this.config.storage && this.config.storage.sessionKey) || 'llk_session_v1';
      try {
        if (typeof this.storage.removeItem === 'function') {
          this.storage.removeItem(diffSessionKey);
          const rawLegacy = this.storage.getItem(legacyKey);
          if (rawLegacy) {
            try {
              const parsed = JSON.parse(rawLegacy);
              if (!parsed || parsed.difficulty === difficultyId) {
                this.storage.removeItem(legacyKey);
              }
            } catch (_e) {
              this.storage.removeItem(legacyKey);
            }
          }
        } else {
          this.storage.setItem(diffSessionKey, '');
          this.storage.setItem(legacyKey, '');
        }
      } catch (_err) {
        // 忽略异常
      }
    }

    _readRawSession(targetDifficultyId = null) {
      if (!this.storage) return null;
      const legacyKey = (this.config.storage && this.config.storage.sessionKey) || 'llk_session_v1';
      try {
        if (targetDifficultyId) {
          const rawDiff = this.storage.getItem(this._getSessionKey(targetDifficultyId));
          if (rawDiff) return JSON.parse(rawDiff);
          const rawLegacy = this.storage.getItem(legacyKey);
          if (rawLegacy) {
            const parsed = JSON.parse(rawLegacy);
            if (parsed && parsed.difficulty === targetDifficultyId) return parsed;
          }
          return null;
        }
        const rawLegacy = this.storage.getItem(legacyKey);
        if (rawLegacy) return JSON.parse(rawLegacy);
        const rawCurr = this.storage.getItem(this._getSessionKey(this.difficultyId));
        return rawCurr ? JSON.parse(rawCurr) : null;
      } catch (_err) {
        return null;
      }
    }

    /**
     * 读取指定难度是否存在可续玩的残局摘要（供主界面大厅展示「继续上次进度」快捷卡片）。
     */
    getSavedSessionSummary(difficultyId = this.difficultyId) {
      const diffId = getDifficultyConfig(difficultyId, this.config).id;
      const saved = this._readRawSession(diffId);
      if (!saved || typeof saved !== 'object' || saved.version !== 1 || saved.difficulty !== diffId) {
        return null;
      }
      const lv = Math.floor(Number(saved.level));
      const score = Math.floor(Number(saved.score));
      if (!Number.isInteger(lv) || lv < 1 || !Number.isFinite(score) || score < 0) {
        return null;
      }
      const def = getLevelDefinition(lv, this.config);
      if (saved.isNextLevelStart === true) {
        return {
          difficultyId: diffId,
          level: lv,
          levelName: def ? def.name : `第 ${lv} 关`,
          shapeName: def ? def.shapeName : '',
          score,
          remainingPairs: null,
          remainingTime: null,
          isNextLevelStart: true,
        };
      }
      if (
        !Array.isArray(saved.grid) ||
        saved.grid.length !== this.rows + 2 ||
        !Number.isFinite(Number(saved.remainingTime)) ||
        Number(saved.remainingTime) <= 0
      ) {
        return null;
      }
      let remTiles = 0;
      for (let r = 1; r <= this.rows; r++) {
        if (!Array.isArray(saved.grid[r]) || saved.grid[r].length !== this.cols + 2) return null;
        for (let c = 1; c <= this.cols; c++) {
          if (saved.grid[r][c] !== null) remTiles++;
        }
      }
      if (remTiles <= 0 || remTiles % 2 !== 0) return null;
      return {
        difficultyId: diffId,
        level: lv,
        levelName: def ? def.name : `第 ${lv} 关`,
        shapeName: def ? def.shapeName : '',
        score,
        remainingPairs: remTiles / 2,
        remainingTime: Math.ceil(Number(saved.remainingTime)),
        isNextLevelStart: false,
      };
    }

    /**
     * 尝试从 localStorage 无感恢复上次未完成的对局（支持按难度恢复，异常时兜底走新局）。
     */
    tryRestoreSession(targetDifficultyId = null) {
      if (!this.storage || !Array.isArray(this.iconEntries) || this.iconEntries.length === 0) {
        return false;
      }
      try {
        const saved = this._readRawSession(targetDifficultyId);
        if (!saved || typeof saved !== 'object' || saved.version !== 1) return false;

        const diffMap = this.config.difficulties || GAME_CONFIG.difficulties;
        if (!saved.difficulty || !diffMap[saved.difficulty]) return false;

        const savedLevel = Math.floor(Number(saved.level));
        const savedScore = Math.floor(Number(saved.score));
        if (!Number.isInteger(savedLevel) || savedLevel < 1) return false;
        if (!Number.isFinite(savedScore) || savedScore < 0) return false;

        const totalLevels = (this.config.levels && this.config.levels.totalLevels) || 50;

        // 情况 A：上次恰好停在过关结算界面，直接续上新的一关并保留累计总分
        if (saved.isNextLevelStart === true) {
          this.difficultyId = saved.difficulty;
          this._saveStorage(this.config.storage.difficultyKey, this.difficultyId);
          this._syncProfileForCurrentDifficulty();
          if (savedLevel > this.unlockedLevel) {
            this.unlockedLevel = Math.min(totalLevels, savedLevel);
            this._saveProfile();
          }
          this.score = savedScore;
          this.levelStartScore = savedScore;
          this.autoShiftNotified = savedLevel > (this.config.levels.autoShiftStartLevel || 11);
          this.startLevel(savedLevel, { preserveScore: true, skipMilestoneToast: true });
          this._emit('onToast', `已自动续上：第 ${this.level} 关 · 得分 ${this.score}`);
          return true;
        }

        // 情况 B：恢复进行中的完整棋盘、时间、道具与巴沙鱼幸运图案
        const savedGrid = saved.grid;
        if (
          !Array.isArray(savedGrid) ||
          savedGrid.length !== this.rows + 2 ||
          !savedGrid.every((r) => Array.isArray(r) && r.length === this.cols + 2)
        ) {
          return false;
        }

        const validIconIds = new Set(this.iconEntries.map((e) => e.id));
        const restoredGrid = [];
        const counts = new Map();
        let remainingCount = 0;

        for (let r = 0; r < this.rows + 2; r++) {
          const rowCopy = [];
          for (let c = 0; c < this.cols + 2; c++) {
            const val = savedGrid[r][c];
            const isBorder = r === 0 || r === this.rows + 1 || c === 0 || c === this.cols + 1;
            if (isBorder) {
              if (val !== null) return false;
              rowCopy.push(null);
            } else if (val === null) {
              rowCopy.push(null);
            } else {
              if (!validIconIds.has(val)) return false;
              rowCopy.push(val);
              remainingCount++;
              counts.set(val, (counts.get(val) || 0) + 1);
            }
          }
          restoredGrid.push(rowCopy);
        }

        if (remainingCount <= 0 || remainingCount % 2 !== 0) return false;
        for (const cnt of counts.values()) {
          if (cnt % 2 !== 0) return false;
        }

        const params = getLevelParams(
          saved.difficulty,
          savedLevel,
          this.iconEntries.length,
          this.config
        );
        const remTime = Number(saved.remainingTime);
        if (!Number.isFinite(remTime) || remTime <= 0) return false;

        const savedItems = saved.items;
        if (!savedItems || typeof savedItems !== 'object') return false;
        const hintCnt = Math.floor(Number(savedItems.hint));
        const shuffleCnt = Math.floor(Number(savedItems.shuffle));
        const bombCnt = Math.floor(Number(savedItems.bomb));
        if (
          !Number.isInteger(hintCnt) || hintCnt < 0 ||
          !Number.isInteger(shuffleCnt) || shuffleCnt < 0 ||
          !Number.isInteger(bombCnt) || bombCnt < 0
        ) {
          return false;
        }

        // 全部字段合法，应用恢复
        this._stopTimer();
        this._clearHint();

        this.difficultyId = saved.difficulty;
        this._saveStorage(this.config.storage.difficultyKey, this.difficultyId);
        this._syncProfileForCurrentDifficulty();
        if (savedLevel > this.unlockedLevel) {
          this.unlockedLevel = Math.min(totalLevels, savedLevel);
          this._saveProfile();
        }

        this.level = savedLevel;
        const shape = typeof getLevelBoardShape === 'function'
          ? getLevelBoardShape(this.difficultyId, this.level, this.config)
          : null;
        this.currentShape = shape && shape.rows === this.rows && shape.cols === this.cols ? shape : null;
        this.currentIconKinds = params.iconKinds;
        this.levelInitialTime = params.timeSeconds;
        this.isRecoveryLevel = Boolean(params.isRecovery);
        this.autoShiftNotified = savedLevel >= (this.config.levels.autoShiftStartLevel || 11);

        this.score = savedScore;
        const savedStartScore = Math.floor(Number(saved.levelStartScore));
        this.levelStartScore =
          Number.isFinite(savedStartScore) && savedStartScore >= 0 && savedStartScore <= savedScore
            ? savedStartScore
            : savedScore;
        if (this.score > this.highScore) {
          this.highScore = this.score;
          this._saveProfile();
        }

        this.grid = restoredGrid;
        if (Board.isDeadlock(this.grid)) {
          Board.shuffleRemaining(this.grid, {
            maxRetries: this.config.board.maxShuffleRetries,
            rng: this.rng,
          });
        }

        this.luckyIconId =
          saved.luckyIconId !== null && saved.luckyIconId !== undefined && validIconIds.has(saved.luckyIconId)
            ? saved.luckyIconId
            : this._pickLuckyIconId();
        this.maxComboChainThisLevel = Math.max(0, Math.floor(Number(saved.maxComboChainThisLevel) || 0));
        this.feverTriggersThisLevel = Math.max(0, Math.floor(Number(saved.feverTriggersThisLevel) || 0));
        this.luckyHitsThisLevel = Math.max(0, Math.floor(Number(saved.luckyHitsThisLevel) || 0));

        this.timeLeft = Math.min(this.levelInitialTime, remTime);
        const savedElapsed = Number(saved.elapsedSeconds);
        this.elapsedSeconds = Number.isFinite(savedElapsed) && savedElapsed >= 0 ? savedElapsed : 0;
        this.lastWarningSec = -1;

        this.selected = null;
        this.isAnimating = false;
        this.comboCount = 0;
        this.lastMatchTime = 0;
        this.feverTimeLeft = 0;
        this._emit('onFeverChange', false);

        this.items = { hint: hintCnt, shuffle: shuffleCnt, bomb: bombCnt };
        this.shiftDirection = getLevelShiftDirection(
          this.level,
          this.shiftModeEnabled,
          this.config
        );

        this.state = 'playing';
        this._emit('onBoardChange', {
          grid: this.grid,
          selected: null,
          hint: null,
        });
        this._refreshXrayHint();
        this._emitState();
        this._emit('onToast', `已自动续上：第 ${this.level} 关 · 得分 ${this.score}`);
        this._startTimer();
        return true;
      } catch (_err) {
        this._clearSession(targetDifficultyId || this.difficultyId);
        return false;
      }
    }

    /**
     * 获取当前难度的长期解锁、星级与残局进度（供主界面大厅与选关展示）。
     */
    getProgress(difficultyId = this.difficultyId) {
      const diff = getDifficultyConfig(difficultyId, this.config);
      const totalLevels = (this.config.levels && this.config.levels.totalLevels) || 50;
      const profile = diff.id === this.difficultyId
        ? {
            bestScore: this.highScore,
            unlockedLevel: this.unlockedLevel,
            clearedLevels: this.clearedLevels.slice(),
            levelStars: { ...this.levelStars },
          }
        : this._loadProfile(diff.id);

      let totalStars = 0;
      for (const lv of profile.clearedLevels) {
        if (lv <= totalLevels) {
          totalStars += Number(profile.levelStars[String(lv)] || 1);
        }
      }
      const clearedCount = profile.clearedLevels.filter((lv) => lv >= 1 && lv <= totalLevels).length;

      return {
        difficultyId: diff.id,
        difficultyLabel: diff.label,
        currentLevel: this.level,
        totalLevels,
        maxStars: totalLevels * 3,
        bestScore: profile.bestScore,
        unlockedLevel: profile.unlockedLevel,
        clearedLevels: profile.clearedLevels,
        clearedCount,
        levelStars: profile.levelStars,
        totalStars,
        savedSession: this.getSavedSessionSummary(diff.id),
      };
    }

    /**
     * 仅切换大厅当前预览/选中的难度（不立刻开局计时）。
     */
    selectDifficultyOnly(difficultyId) {
      const diff = getDifficultyConfig(difficultyId, this.config);
      this.difficultyId = diff.id;
      this._saveStorage(this.config.storage.difficultyKey, this.difficultyId);
      this._syncProfileForCurrentDifficulty();
      this._emitState();
      return this.getProgress(this.difficultyId);
    }

    /**
     * 从游戏内返回主界面大厅：立即暂停计时、停止自动消、静默保存残局并退出狂热态。
     */
    pauseForLobby() {
      this.stopAutoSolve();
      this._stopTimer();
      this._clearHint();
      if (this.feverTimeLeft > 0) {
        this.feverTimeLeft = 0;
        this._emit('onFeverChange', false);
      }
      if (this.state === 'playing' || this.state === 'paused') {
        this.saveSession();
      }
      this.state = 'idle';
      this._emitState();
    }

    // ---- 老板专属隐藏特权接口（平时全关，触发暗号后按需调用） ----

    setFreezeTime(enabled) {
      this.cheats.freezeTime = Boolean(enabled);
      this._emitState();
    }

    setXrayHint(enabled) {
      this.cheats.xrayHint = Boolean(enabled);
      if (this.cheats.xrayHint) {
        this._refreshXrayHint();
      } else {
        this._clearHint();
      }
      this._emitState();
    }

    setInfiniteItems(enabled) {
      this.cheats.infiniteItems = Boolean(enabled);
      this._emitState();
    }

    refillItems() {
      const full = getDifficultyItems(this.difficultyId, this.config);
      this.items = {
        hint: Math.max(this.items.hint, full.hint),
        shuffle: Math.max(this.items.shuffle, full.shuffle),
        bomb: Math.max(this.items.bomb, full.bomb),
      };
      if (this.state === 'playing' || this.state === 'paused') {
        this.saveSession();
      }
      this._emitState();
      this._emit('onToast', '🎒 道具已全部补满！');
    }

    unlockAllLevels() {
      const totalLevels = (this.config.levels && this.config.levels.totalLevels) || 50;
      this.unlockedLevel = totalLevels;
      this._saveProfile();
      this._emitState();
      this._emit('onToast', `🔓 已解锁当前难度全部 ${totalLevels} 关！`);
    }

    _refreshXrayHint() {
      if (!this.cheats.xrayHint || this.state !== 'playing' || this.isAnimating) return;
      const hint = Board.findHint(this.grid);
      this.activeHint = hint || null;
      this._emit('onHintChange', this.activeHint);
    }

    stopAutoSolve() {
      this.autoSolving = false;
      if (this._autoSolveTimerId !== null) {
        clearTimeout(this._autoSolveTimerId);
        this._autoSolveTimerId = null;
      }
    }

    startAutoSolve(intervalMs = 120) {
      if (this.state !== 'playing') {
        this._emit('onToast', '请先进入任意关卡再使用优雅自动消哦');
        return false;
      }
      if (this.autoSolving) return true;
      this.autoSolving = true;
      const stepDelay = Math.max(40, Number(intervalMs) || 120);

      const runStep = async () => {
        if (!this.autoSolving || this.state !== 'playing') {
          this.stopAutoSolve();
          return;
        }
        if (this.isAnimating) {
          this._autoSolveTimerId = setTimeout(runStep, 40);
          return;
        }
        const pair = Board.findHint(this.grid);
        if (!pair) {
          this.stopAutoSolve();
          return;
        }
        // 清理原有选中态，按正常消除流程选中并配对消除（保留连击、狂热、音效与加分）
        this.selected = null;
        await this.handleTileClick(pair.a);
        if (!this.autoSolving || this.state !== 'playing') {
          this.stopAutoSolve();
          return;
        }
        await this.handleTileClick(pair.b);
        if (this.autoSolving && this.state === 'playing') {
          this._autoSolveTimerId = setTimeout(runStep, stepDelay);
        } else {
          this.stopAutoSolve();
        }
      };

      this._autoSolveTimerId = setTimeout(runStep, 30);
      return true;
    }

    /**
     * 选关进入已解锁的指定关卡（未解锁时弹轻量提示，不跳转）。
     */
    selectLevel(targetLevel) {
      const lv = Math.floor(Number(targetLevel) || 1);
      if (lv < 1 || lv > this.unlockedLevel) {
        const needLv = Math.max(1, lv - 1);
        this._emit('onToast', `先通关第 ${needLv} 关解锁哦`);
        return false;
      }
      this.score = 0;
      this.levelStartScore = 0;
      this.autoShiftNotified = lv > (this.config.levels.autoShiftStartLevel || 11);
      this.startLevel(lv, { preserveScore: false });
      return true;
    }

    _pickLuckyIconId() {
      const counts = Board.countByIcon(this.grid);
      const ids = Array.from(counts.keys());
      if (ids.length === 0) return null;
      const idx = Math.min(ids.length - 1, Math.floor(this.rng() * ids.length));
      return ids[idx];
    }

    _getMilestoneToast(params) {
      const lv = params.level;
      const shapeName = params.shapeName || '';
      const autoStart = this.config.levels.autoShiftStartLevel || 11;

      if (lv === 1) {
        return '🐟 巴沙鱼开局祝福：连连看大冒险启动，5 连击可触发狂热！';
      }
      if (lv === 5) {
        return `🐟 第 5 关 · ${shapeName}：进阶鱼群认证，手感正火热！`;
      }
      if (lv === autoStart) {
        if (!this.autoShiftNotified) {
          this.autoShiftNotified = true;
          return `🐟 第 ${lv} 关 · ${shapeName}：自动开启方块平移模式，第 2 章甜心工坊开启！`;
        }
        return null;
      }
      if (lv > autoStart && !this.autoShiftNotified) {
        this.autoShiftNotified = true;
        if (lv === 15) {
          return `🐟 第 15 关 · ${shapeName}：本尊驾到！自动开启方块平移，且回血局消一对多加 1 秒！`;
        }
        if (params.isRecovery) {
          return `🐟 第 ${lv} 关 · ${shapeName}：自动开启方块平移，巴沙鱼回血局消一对多加 1 秒！`;
        }
        return `已进入第 ${lv} 关，自动开启方块平移模式`;
      }
      if (lv === 15) {
        return `🐟 第 15 关 · ${shapeName}：本尊驾到，消一对多加 1 秒！`;
      }
      if (lv === 50) {
        return `🏆 第 50 关 · 巴沙鱼终极冠军：压轴回血决战，消一对多加 1 秒！`;
      }
      if (lv >= 20 && lv % 10 === 0) {
        return `🐟 第 ${lv} 关 · ${shapeName}：巴沙鱼殿堂级玩家，回血局消一对多加 1 秒！`;
      }
      if (params.isRecovery) {
        return `🐟 第 ${lv} 关 · ${shapeName}：巴沙鱼回血局激活，消一对额外 +1 秒！`;
      }
      if (params.isSprint) {
        return `⚡ 第 ${lv} 关 · ${shapeName}：紧凑冲刺局，快节奏连击冲高分！`;
      }
      return null;
    }

    /**
     * 注入统一图案库并按需启动游戏（autoStart: false 时仅初始化档案供主界面大厅展示）。
     */
    setIconLibrary(
      iconEntries,
      { difficultyId = null, rows = null, cols = null, restoreSession = false, autoStart = true } = {}
    ) {
      this.iconEntries = Array.isArray(iconEntries) ? iconEntries : [];
      if (rows) this.rows = rows;
      if (cols) this.cols = cols;
      if (difficultyId) {
        this.difficultyId = getDifficultyConfig(difficultyId, this.config).id;
        this._saveStorage(this.config.storage.difficultyKey, this.difficultyId);
      }
      this._syncProfileForCurrentDifficulty();
      if (!autoStart) {
        this.state = 'idle';
        this._emitState();
        return;
      }
      if (restoreSession && !difficultyId && this.tryRestoreSession()) {
        return;
      }
      this.score = 0;
      this.levelStartScore = 0;
      this.autoShiftNotified = false;
      this.startLevel(1);
    }

    /**
     * 切换难度（保存偏好、加载对应难度最高分/解锁进度并从第 1 关重新开始）。
     */
    setDifficulty(difficultyId) {
      const diff = getDifficultyConfig(difficultyId, this.config);
      this.difficultyId = diff.id;
      this._saveStorage(this.config.storage.difficultyKey, this.difficultyId);
      this._syncProfileForCurrentDifficulty();
      this.score = 0;
      this.levelStartScore = 0;
      this.autoShiftNotified = false;
      this.startLevel(1);
    }

    /**
     * 启动指定关卡（按当前难度曲线计算图案种类、道具配额与时间，第 10 关起自动开启平移模式）。
     */
    startLevel(levelNumber, { preserveScore = false, skipMilestoneToast = false } = {}) {
      this.stopAutoSolve();
      this._stopTimer();
      this._clearHint();

      // 切关后自动解除本关时间冻结
      this.cheats.freezeTime = false;

      this.level = Math.max(1, Number(levelNumber) || 1);
      if (this.level === 1 && !preserveScore) {
        this.score = 0;
        this.autoShiftNotified = false;
      }
      this.levelStartScore = this.score;

      const params = getLevelParams(
        this.difficultyId,
        this.level,
        this.iconEntries.length,
        this.config
      );
      const shape = typeof getLevelBoardShape === 'function'
        ? getLevelBoardShape(this.difficultyId, this.level, this.config)
        : null;
      const useMask = shape && shape.rows === this.rows && shape.cols === this.cols;
      this.currentShape = useMask ? shape : null;
      this.currentIconKinds = params.iconKinds;
      this.levelInitialTime = params.timeSeconds;
      this.isRecoveryLevel = Boolean(params.isRecovery);

      this.grid = Board.generateBoard({
        rows: this.rows,
        cols: this.cols,
        iconEntries: this.iconEntries,
        iconKinds: params.iconKinds,
        mask: useMask ? shape.mask : null,
        maxRetries: this.config.board.maxShuffleRetries,
        rng: this.rng,
      });

      // 每关开局从当前棋盘实际抽中的图案里随机选 1 种作为巴沙鱼幸运图案
      this.luckyIconId = this._pickLuckyIconId();
      this.luckyHitsThisLevel = 0;

      this.timeLeft = this.levelInitialTime;
      this.elapsedSeconds = 0;
      this.lastWarningSec = -1;

      this.selected = null;
      this.isAnimating = false;
      this.comboCount = 0;
      this.lastMatchTime = 0;
      this.maxComboChainThisLevel = 0;

      this.feverTimeLeft = 0;
      this.feverTriggersThisLevel = 0;
      this._emit('onFeverChange', false);

      this.items = getDifficultyItems(this.difficultyId, this.config);

      this.shiftDirection = getLevelShiftDirection(
        this.level,
        this.shiftModeEnabled,
        this.config
      );

      this.state = 'playing';
      this._emit('onBoardChange', {
        grid: this.grid,
        selected: this.selected,
        hint: this.activeHint,
      });
      this._refreshXrayHint();
      this._emitState();
      this.saveSession();

      // 里程碑 / 自动平移 / 巴沙鱼回血局非阻塞轻提示（2.5 秒自动消失）
      if (!skipMilestoneToast) {
        const milestoneMsg = this._getMilestoneToast(params);
        if (milestoneMsg) {
          this._emit('onToast', milestoneMsg);
        }
      }

      this._startTimer();
    }

    /**
     * 重新开始当前关卡（保持当前难度与关卡号，恢复本关起始分）。
     */
    restartLevel() {
      this.score = this.levelStartScore;
      this.startLevel(this.level);
    }

    /**
     * 进入下一关（累计得分继续保留）。
     */
    nextLevel() {
      this.startLevel(this.level + 1);
    }

    /**
     * 切换暂停/继续。
     */
    togglePause() {
      if (this.isAnimating) return;
      if (this.state === 'playing') {
        this.stopAutoSolve();
        this.state = 'paused';
        this._stopTimer();
        this._emitState();
      } else if (this.state === 'paused') {
        this.state = 'playing';
        this._startTimer();
        this._refreshXrayHint();
        this._emitState();
      }
    }

    /**
     * 处理玩家点击棋盘格子。
     */
    async handleTileClick(pos) {
      if (this.state !== 'playing' || this.isAnimating) return { status: 'ignored' };
      if (!pos) return { status: 'ignored' };
      const { r, c } = pos;
      if (
        r < 1 ||
        r > this.rows ||
        c < 1 ||
        c > this.cols ||
        this.grid[r][c] === null
      ) {
        return { status: 'ignored' };
      }

      if (!this.selected) {
        this.selected = { r, c };
        this._emit('onSound', 'select');
        this._emit('onSelectionChange', this.selected);
        return { status: 'selected', selected: this.selected };
      }

      if (this.selected.r === r && this.selected.c === c) {
        this.selected = null;
        this._emit('onSound', 'deselect');
        this._emit('onSelectionChange', null);
        return { status: 'deselected' };
      }

      const first = this.selected;
      const second = { r, c };
      const path = Pathfinder.findPath(this.grid, first, second);

      if (!path) {
        this.selected = second;
        this._emit('onSound', 'error');
        this._emit('onMismatch', { first, second });
        this._emit('onSelectionChange', this.selected);
        return { status: 'mismatch', selected: this.selected };
      }

      return this._executeMatch(first, second, path, { isBomb: false });
    }

    async _executeMatch(first, second, path, { isBomb = false } = {}) {
      this.isAnimating = true;
      this.selected = null;
      this._clearHint();
      this._emit('onSelectionChange', null);

      const matchedIconId = this.grid[first.r] ? this.grid[first.r][first.c] : null;
      const diffScoring = getDifficultyScoring(this.difficultyId, this.config);
      const feverCfg = this.config.fever || GAME_CONFIG.fever;
      const bashayuCfg = this.config.bashayu || GAME_CONFIG.bashayu;

      const now = this.nowFn();
      if (!isBomb && this.lastMatchTime > 0 && now - this.lastMatchTime <= diffScoring.comboWindowMs) {
        this.comboCount += 1;
      } else {
        this.comboCount = 0;
      }
      if (!isBomb) {
        this.lastMatchTime = now;
        const chain = this.comboCount + 1;
        if (chain > this.maxComboChainThisLevel) {
          this.maxComboChainThisLevel = chain;
        }
      }

      // 狂热连击（Fever）：连击窗口内达成 5 连击触发（持续 8s），期间每次继续消除延长 1s（封顶 10s）
      let feverJustTriggered = false;
      const wasInFever = this.feverTimeLeft > 0;
      if (!isBomb) {
        const comboChain = this.comboCount + 1;
        if (wasInFever) {
          this.feverTimeLeft = Math.min(
            feverCfg.maxDurationSec,
            this.feverTimeLeft + feverCfg.extendSec
          );
        } else if (comboChain >= feverCfg.triggerComboChain) {
          this.feverTimeLeft = feverCfg.durationSec;
          this.feverTriggersThisLevel += 1;
          feverJustTriggered = true;
          this._emit('onFeverChange', true);
        }
      }
      const isFeverActive = this.feverTimeLeft > 0;

      const baseScoreInfo = isBomb
        ? {
            base: diffScoring.baseMatchPoints,
            bonus: 0,
            rawTotal: diffScoring.baseMatchPoints,
            feverMultiplier: isFeverActive ? feverCfg.scoreMultiplier : 1,
            total: isFeverActive
              ? Math.floor(diffScoring.baseMatchPoints * feverCfg.scoreMultiplier)
              : diffScoring.baseMatchPoints,
          }
        : calculateMatchScore(this.comboCount, this.config, this.difficultyId, {
            isFever: isFeverActive,
          });

      // 巴沙鱼幸运图案暴击（+30 分）
      const isLuckyMatch = this.luckyIconId !== null && matchedIconId === this.luckyIconId;
      const luckyBonus = isLuckyMatch ? bashayuCfg.luckyBonusPoints : 0;
      if (isLuckyMatch) {
        this.luckyHitsThisLevel += 1;
      }

      const scoreInfo = {
        ...baseScoreInfo,
        isFever: isFeverActive,
        feverJustTriggered,
        isLucky: isLuckyMatch,
        luckyBonus,
        total: baseScoreInfo.total + luckyBonus,
      };

      this.score += scoreInfo.total;
      this._updateHighScore();

      // 时间回复：基础 +2s + 狂热额外 +1s + 巴沙鱼回血局额外 +1s（封顶不超本关初始时间）
      let timeBonusSec = this.config.timing.matchBonusSeconds;
      if (isFeverActive) {
        timeBonusSec += feverCfg.extraTimeBonusSec;
      }
      if (this.isRecoveryLevel) {
        timeBonusSec += bashayuCfg.recoveryExtraTimeSec;
      }
      this.timeLeft = Math.min(this.levelInitialTime, this.timeLeft + timeBonusSec);

      this._emit('onSound', isBomb ? 'bomb' : { type: 'match', combo: this.comboCount });
      if (!isBomb && (this.comboCount >= 1 || isFeverActive)) {
        this._emit('onCombo', {
          comboChain: this.comboCount + 1,
          bonus: scoreInfo.bonus,
          total: scoreInfo.total,
          isFever: isFeverActive,
          feverJustTriggered,
          feverTimeLeft: this.feverTimeLeft,
        });
      }
      if (isLuckyMatch) {
        this._emit('onLuckyMatch', {
          a: first,
          b: second,
          iconId: matchedIconId,
          bonus: luckyBonus,
        });
      }
      this._emitState();

      const animPromise = isBomb
        ? this._emit('onAnimateBomb', { a: first, b: second })
        : this._emit('onAnimateMatch', { a: first, b: second, path, fast: this.autoSolving });
      if (animPromise && typeof animPromise.then === 'function') {
        await animPromise;
      }

      Board.removePair(this.grid, first, second);

      let shifted = false;
      if (this.shiftDirection && Board.countRemaining(this.grid) > 0) {
        shifted = Board.applyShift(this.grid, this.shiftDirection);
      }

      this.isAnimating = false;

      const remaining = Board.countRemaining(this.grid);
      if (remaining === 0) {
        this._emit('onBoardChange', { grid: this.grid, selected: null, hint: null });
        this._handleLevelClear();
        return { status: 'cleared', scoreInfo, comboCount: this.comboCount };
      }

      let autoShuffled = false;
      if (Board.isDeadlock(this.grid)) {
        Board.shuffleRemaining(this.grid, {
          maxRetries: this.config.board.maxShuffleRetries,
          rng: this.rng,
        });
        autoShuffled = true;
        this._emit('onSound', 'shuffle');
        this._emit('onToast', '没有可消除的啦，已为你重排~');
      }

      this._emit('onBoardChange', { grid: this.grid, selected: null, hint: null });
      this._refreshXrayHint();
      this._emitState();
      this.saveSession();

      return {
        status: 'matched',
        scoreInfo,
        comboCount: this.comboCount,
        isFever: isFeverActive,
        isLucky: isLuckyMatch,
        shifted,
        autoShuffled,
        remaining,
      };
    }

    _handleLevelClear() {
      this.stopAutoSolve();
      this._stopTimer();
      if (this.feverTimeLeft > 0) {
        this.feverTimeLeft = 0;
        this._emit('onFeverChange', false);
      }
      this.state = 'cleared';
      const totalLevels = (this.config.levels && this.config.levels.totalLevels) || 50;
      const diffScoring = getDifficultyScoring(this.difficultyId, this.config);
      const remainSec = Math.max(0, Math.floor(this.timeLeft));
      const timeBonus = remainSec * diffScoring.clearTimeBonusPerSec;
      this.score += timeBonus;

      // 星级评定：剩余时间 >= 50% 得 3 星、>= 25% 得 2 星、通关即得 1 星，仅保留历史最高星
      const stars = calculateStarRating(this.timeLeft, this.levelInitialTime);
      const prevStars = Number(this.levelStars[String(this.level)] || 0);
      if (stars > prevStars) {
        this.levelStars = { ...this.levelStars, [String(this.level)]: stars };
      }

      // 更新分难度长期档案：已通关列表、最高解锁关卡与历史最高分
      if (!this.clearedLevels.includes(this.level)) {
        this.clearedLevels = this.clearedLevels.concat(this.level).sort((a, b) => a - b);
      }
      const isAllClearedFinale = this.level >= totalLevels;
      this.unlockedLevel = Math.min(totalLevels, Math.max(this.unlockedLevel, this.level + 1));
      if (this.score > this.highScore) {
        this.highScore = this.score;
      }
      this._saveProfile();
      if (isAllClearedFinale) {
        this._clearSession();
      } else {
        this.saveSession({ isNextLevelStart: true, nextLevel: this.level + 1 });
      }

      const nextLevelParams = isAllClearedFinale
        ? null
        : getLevelParams(
            this.difficultyId,
            this.level + 1,
            this.iconEntries.length,
            this.config
          );

      const remainingRatio = this.levelInitialTime > 0
        ? this.timeLeft / this.levelInitialTime
        : 0;
      const progress = this.getProgress(this.difficultyId);

      this._emit('onSound', 'clear');
      this._emitState();
      this._emit('onLevelClear', {
        level: this.level,
        difficultyId: this.difficultyId,
        difficultyLabel: getDifficultyConfig(this.difficultyId, this.config).label,
        shapeName: this.currentShape ? this.currentShape.name : '',
        score: this.score,
        levelGained: this.score - this.levelStartScore,
        elapsedSeconds: Math.round(this.elapsedSeconds),
        remainingSeconds: remainSec,
        initialSeconds: this.levelInitialTime,
        remainingRatio,
        stars,
        totalStars: progress.totalStars,
        maxStars: progress.maxStars,
        clearedCount: progress.clearedCount,
        totalLevels,
        isAllClearedFinale,
        maxComboChain: this.maxComboChainThisLevel,
        feverCount: this.feverTriggersThisLevel,
        luckyHits: this.luckyHitsThisLevel,
        timeBonus,
        highScore: this.highScore,
        unlockedLevel: this.unlockedLevel,
        nextLevelParams,
      });
    }

    _handleTimeOut() {
      this.stopAutoSolve();
      this._stopTimer();
      if (this.feverTimeLeft > 0) {
        this.feverTimeLeft = 0;
        this._emit('onFeverChange', false);
      }
      this.timeLeft = 0;
      this.state = 'failed';
      this.selected = null;
      this._clearHint();
      this._clearSession();
      this._emit('onSound', 'gameover');
      this._emitState();
      this._emit('onGameOver', {
        level: this.level,
        score: this.score,
        highScore: this.highScore,
        remainingPairs: Math.ceil(Board.countRemaining(this.grid) / 2),
      });
    }

    useHint() {
      if (this.state !== 'playing' || this.isAnimating) return null;
      if (this.activeHint && !this.cheats.xrayHint) {
        this._emit('onHintChange', this.activeHint);
        return this.activeHint;
      }
      if (!this.cheats.infiniteItems && this.items.hint <= 0) {
        this._emit('onToast', '本关提示次数已用完啦~');
        return null;
      }

      const hint = Board.findHint(this.grid);
      if (!hint) {
        Board.shuffleRemaining(this.grid, { rng: this.rng });
        this._emit('onBoardChange', { grid: this.grid, selected: null, hint: null });
        return this.useHint();
      }

      if (!this.cheats.infiniteItems) {
        this.items.hint -= 1;
      }
      this.activeHint = hint;
      this._emit('onSound', 'hint');
      this._emit('onHintChange', hint);
      this._emitState();
      this.saveSession();

      if (!this.cheats.xrayHint) {
        this.hintTimerId = setTimeout(() => {
          this._clearHint();
        }, this.config.items.hintDurationMs);
      }

      return hint;
    }

    useShuffle() {
      if (this.state !== 'playing' || this.isAnimating) return false;
      if (!this.cheats.infiniteItems && this.items.shuffle <= 0) {
        this._emit('onToast', '本关重排次数已用完啦~');
        return false;
      }

      if (!this.cheats.infiniteItems) {
        this.items.shuffle -= 1;
      }
      this.selected = null;
      this._clearHint();
      Board.shuffleRemaining(this.grid, {
        maxRetries: this.config.board.maxShuffleRetries,
        rng: this.rng,
      });

      this._emit('onSound', 'shuffle');
      this._emit('onToast', '已为你重新排列方块~');
      this._emit('onBoardChange', { grid: this.grid, selected: null, hint: null });
      this._refreshXrayHint();
      this._emitState();
      this.saveSession();
      return true;
    }

    async useBomb() {
      if (this.state !== 'playing' || this.isAnimating) return null;
      if (!this.cheats.infiniteItems && this.items.bomb <= 0) {
        this._emit('onToast', '本关炸弹次数已用完啦~');
        return null;
      }

      const pair = Board.findRandomSamePair(this.grid, this.rng);
      if (!pair) return null;

      if (!this.cheats.infiniteItems) {
        this.items.bomb -= 1;
      }
      return this._executeMatch(pair.a, pair.b, null, { isBomb: true });
    }

    _clearHint() {
      if (this.hintTimerId !== null) {
        clearTimeout(this.hintTimerId);
        this.hintTimerId = null;
      }
      if (this.activeHint) {
        this.activeHint = null;
        this._emit('onHintChange', null);
      }
    }

    _updateHighScore() {
      if (this.score > this.highScore) {
        this.highScore = this.score;
        this._saveProfile();
      }
    }

    _startTimer() {
      this._stopTimer();
      this.lastTickAt = this.nowFn();
      this.timerId = setInterval(() => {
        this.tick();
      }, this.config.timing.tickIntervalMs);
    }

    _stopTimer() {
      if (this.timerId !== null) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
    }

    tick(customDeltaSec = null) {
      if (this.state !== 'playing') return;
      let deltaSec;
      if (typeof customDeltaSec === 'number') {
        deltaSec = customDeltaSec;
      } else {
        const now = this.nowFn();
        deltaSec = Math.max(0, (now - this.lastTickAt) / 1000);
        this.lastTickAt = now;
      }

      this.elapsedSeconds += deltaSec;
      if (!this.cheats.freezeTime) {
        this.timeLeft = Math.max(0, this.timeLeft - deltaSec);
      }

      // 狂热连击倒计时同步衰减，结束后淡出特效
      let feverJustEnded = false;
      if (this.feverTimeLeft > 0) {
        this.feverTimeLeft = Math.max(0, this.feverTimeLeft - deltaSec);
        if (this.feverTimeLeft === 0) {
          feverJustEnded = true;
        }
      }

      const ratio = this.levelInitialTime > 0 ? this.timeLeft / this.levelInitialTime : 0;
      const secInt = Math.ceil(this.timeLeft);
      if (ratio <= this.config.timing.warningThreshold && secInt <= 10 && secInt > 0 && secInt !== this.lastWarningSec) {
        this.lastWarningSec = secInt;
        this._emit('onSound', 'tick');
      }

      if (this.timeLeft <= 0) {
        this._handleTimeOut();
        return;
      }

      if (feverJustEnded) {
        this._emit('onFeverChange', false);
        this._emitState();
      }
      this._emit('onTimerTick', this.getSnapshot());
    }

    getSnapshot() {
      const remainingTiles = Board.countRemaining(this.grid);
      const ratio = this.levelInitialTime > 0 ? this.timeLeft / this.levelInitialTime : 0;
      const diff = getDifficultyConfig(this.difficultyId, this.config);
      return {
        state: this.state,
        difficultyId: diff.id,
        difficultyLabel: diff.label,
        level: this.level,
        shapeId: this.currentShape ? this.currentShape.id : 'rect',
        shapeName: this.currentShape ? this.currentShape.name : '',
        iconKinds: this.currentIconKinds,
        score: this.score,
        highScore: this.highScore,
        timeLeft: this.timeLeft,
        levelInitialTime: this.levelInitialTime,
        timeRatio: Math.max(0, Math.min(1, ratio)),
        isLowTime: ratio <= this.config.timing.warningThreshold,
        remainingPairs: Math.ceil(remainingTiles / 2),
        items: { ...this.items },
        shiftModeEnabled: this.shiftModeEnabled,
        shiftDirection: this.shiftDirection,
        isAutoShift: this.level >= this.config.levels.autoShiftStartLevel,
        isFever: this.feverTimeLeft > 0,
        feverTimeLeft: this.feverTimeLeft,
        luckyIconId: this.luckyIconId,
        isRecoveryLevel: this.isRecoveryLevel,
        unlockedLevel: this.unlockedLevel,
        clearedLevels: this.clearedLevels.slice(),
        levelStars: { ...this.levelStars },
        cheats: { ...this.cheats },
        autoSolving: this.autoSolving,
      };
    }

    _emitState() {
      this._emit('onStateChange', this.getSnapshot());
    }

    destroy() {
      this.stopAutoSolve();
      this._stopTimer();
      this._clearHint();
    }
  }

  return { GameController };
});
