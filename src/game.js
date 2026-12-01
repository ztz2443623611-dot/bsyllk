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
      this.highScore = this._loadHighScoreForDifficulty(this.difficultyId);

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

      // 巴沙鱼专属：本关幸运图案 & 回血局状态
      this.luckyIconId = null;
      this.luckyHitsThisLevel = 0;
      this.isRecoveryLevel = false;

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
      const autoStart = this.config.levels.autoShiftStartLevel || 10;

      if (lv === 1) {
        return '🐟 巴沙鱼开局祝福：连连看大冒险启动，5 连击可触发狂热！';
      }
      if (lv === 5) {
        return `🐟 第 5 关 · ${shapeName}：进阶鱼群认证，手感正火热！`;
      }
      if (lv === autoStart) {
        if (!this.autoShiftNotified) {
          this.autoShiftNotified = true;
          return `🐟 第 ${lv} 关 · ${shapeName}：自动开启方块平移模式，巴沙鱼大师试炼！`;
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
      if (lv >= 20 && lv % 10 === 0) {
        return `🐟 第 ${lv} 关 · ${shapeName}：巴沙鱼殿堂级玩家，回血局消一对多加 1 秒！`;
      }
      if (params.isRecovery) {
        return `🐟 第 ${lv} 关 · ${shapeName}：巴沙鱼回血局激活，消一对额外 +1 秒！`;
      }
      return null;
    }

    /**
     * 注入统一图案库并启动第 1 关。
     */
    setIconLibrary(iconEntries, { difficultyId = null, rows = null, cols = null } = {}) {
      this.iconEntries = Array.isArray(iconEntries) ? iconEntries : [];
      if (rows) this.rows = rows;
      if (cols) this.cols = cols;
      if (difficultyId) {
        this.difficultyId = getDifficultyConfig(difficultyId, this.config).id;
        this._saveStorage(this.config.storage.difficultyKey, this.difficultyId);
      }
      this.highScore = this._loadHighScoreForDifficulty(this.difficultyId);
      this.score = 0;
      this.levelStartScore = 0;
      this.autoShiftNotified = false;
      this.startLevel(1);
    }

    /**
     * 切换难度（保存偏好、加载对应难度最高分并从第 1 关重新开始）。
     */
    setDifficulty(difficultyId) {
      const diff = getDifficultyConfig(difficultyId, this.config);
      this.difficultyId = diff.id;
      this._saveStorage(this.config.storage.difficultyKey, this.difficultyId);
      this.highScore = this._loadHighScoreForDifficulty(this.difficultyId);
      this.score = 0;
      this.levelStartScore = 0;
      this.autoShiftNotified = false;
      this.startLevel(1);
    }

    /**
     * 启动指定关卡（按当前难度曲线计算图案种类、道具配额与时间，第 10 关起自动开启平移模式）。
     */
    startLevel(levelNumber) {
      this._stopTimer();
      this._clearHint();

      this.level = Math.max(1, Number(levelNumber) || 1);
      if (this.level === 1) {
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
      this._emitState();

      // 里程碑 / 自动平移 / 巴沙鱼回血局非阻塞轻提示（2.5 秒自动消失）
      const milestoneMsg = this._getMilestoneToast(params);
      if (milestoneMsg) {
        this._emit('onToast', milestoneMsg);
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
        this.state = 'paused';
        this._stopTimer();
        this._emitState();
      } else if (this.state === 'paused') {
        this.state = 'playing';
        this._startTimer();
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
        : this._emit('onAnimateMatch', { a: first, b: second, path });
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
      this._emitState();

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
      this._stopTimer();
      this.feverTimeLeft = 0;
      this.state = 'cleared';
      const diffScoring = getDifficultyScoring(this.difficultyId, this.config);
      const remainSec = Math.max(0, Math.floor(this.timeLeft));
      const timeBonus = remainSec * diffScoring.clearTimeBonusPerSec;
      this.score += timeBonus;
      this._updateHighScore();

      const nextLevelParams = getLevelParams(
        this.difficultyId,
        this.level + 1,
        this.iconEntries.length,
        this.config
      );

      const remainingRatio = this.levelInitialTime > 0
        ? this.timeLeft / this.levelInitialTime
        : 0;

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
        maxComboChain: this.maxComboChainThisLevel,
        feverCount: this.feverTriggersThisLevel,
        luckyHits: this.luckyHitsThisLevel,
        timeBonus,
        highScore: this.highScore,
        nextLevelParams,
      });
    }

    _handleTimeOut() {
      this._stopTimer();
      this.feverTimeLeft = 0;
      this.timeLeft = 0;
      this.state = 'failed';
      this.selected = null;
      this._clearHint();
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
      if (this.activeHint) {
        this._emit('onHintChange', this.activeHint);
        return this.activeHint;
      }
      if (this.items.hint <= 0) {
        this._emit('onToast', '本关提示次数已用完啦~');
        return null;
      }

      const hint = Board.findHint(this.grid);
      if (!hint) {
        Board.shuffleRemaining(this.grid, { rng: this.rng });
        this._emit('onBoardChange', { grid: this.grid, selected: null, hint: null });
        return this.useHint();
      }

      this.items.hint -= 1;
      this.activeHint = hint;
      this._emit('onSound', 'hint');
      this._emit('onHintChange', hint);
      this._emitState();

      this.hintTimerId = setTimeout(() => {
        this._clearHint();
      }, this.config.items.hintDurationMs);

      return hint;
    }

    useShuffle() {
      if (this.state !== 'playing' || this.isAnimating) return false;
      if (this.items.shuffle <= 0) {
        this._emit('onToast', '本关重排次数已用完啦~');
        return false;
      }

      this.items.shuffle -= 1;
      this.selected = null;
      this._clearHint();
      Board.shuffleRemaining(this.grid, {
        maxRetries: this.config.board.maxShuffleRetries,
        rng: this.rng,
      });

      this._emit('onSound', 'shuffle');
      this._emit('onToast', '已为你重新排列方块~');
      this._emit('onBoardChange', { grid: this.grid, selected: null, hint: null });
      this._emitState();
      return true;
    }

    async useBomb() {
      if (this.state !== 'playing' || this.isAnimating) return null;
      if (this.items.bomb <= 0) {
        this._emit('onToast', '本关炸弹次数已用完啦~');
        return null;
      }

      const pair = Board.findRandomSamePair(this.grid, this.rng);
      if (!pair) return null;

      this.items.bomb -= 1;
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
        const key = getHighScoreStorageKey(this.difficultyId, this.config);
        this._saveStorage(key, this.highScore);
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
      this.timeLeft = Math.max(0, this.timeLeft - deltaSec);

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
      };
    }

    _emitState() {
      this._emit('onStateChange', this.getSnapshot());
    }

    destroy() {
      this._stopTimer();
      this._clearHint();
    }
  }

  return { GameController };
});
