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
      this.highScore = this._loadNumber(config.storage.highScoreKey, 0);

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

      this.items = {
        hint: config.items.hintPerLevel,
        shuffle: config.items.shufflePerLevel,
        bomb: config.items.bombPerLevel,
      };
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
      this.score = 0;
      this.levelStartScore = 0;
      this.autoShiftNotified = false;
      this.startLevel(1);
    }

    /**
     * 切换难度（保存偏好并从第 1 关重新开始）。
     */
    setDifficulty(difficultyId) {
      const diff = getDifficultyConfig(difficultyId, this.config);
      this.difficultyId = diff.id;
      this._saveStorage(this.config.storage.difficultyKey, this.difficultyId);
      this.score = 0;
      this.levelStartScore = 0;
      this.autoShiftNotified = false;
      this.startLevel(1);
    }

    /**
     * 启动指定关卡（按当前难度曲线计算图案种类与时间，第 10 关起自动开启平移模式）。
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

      this.grid = Board.generateBoard({
        rows: this.rows,
        cols: this.cols,
        iconEntries: this.iconEntries,
        iconKinds: params.iconKinds,
        mask: useMask ? shape.mask : null,
        maxRetries: this.config.board.maxShuffleRetries,
        rng: this.rng,
      });

      this.timeLeft = this.levelInitialTime;
      this.elapsedSeconds = 0;
      this.lastWarningSec = -1;

      this.selected = null;
      this.isAnimating = false;
      this.comboCount = 0;
      this.lastMatchTime = 0;

      this.items = {
        hint: this.config.items.hintPerLevel,
        shuffle: this.config.items.shufflePerLevel,
        bomb: this.config.items.bombPerLevel,
      };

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

      // 从第 10 关起自动开启平移模式，并在界面提示一次
      if (params.autoShift && !this.autoShiftNotified) {
        this.autoShiftNotified = true;
        this._emit(
          'onToast',
          `已进入第 ${this.level} 关，自动开启方块平移模式`
        );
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

      const now = this.nowFn();
      if (!isBomb && this.lastMatchTime > 0 && now - this.lastMatchTime <= this.config.scoring.comboWindowMs) {
        this.comboCount += 1;
      } else {
        this.comboCount = 0;
      }
      if (!isBomb) {
        this.lastMatchTime = now;
      }

      const scoreInfo = isBomb
        ? { base: this.config.scoring.baseMatchPoints, bonus: 0, total: this.config.scoring.baseMatchPoints }
        : calculateMatchScore(this.comboCount, this.config);

      this.score += scoreInfo.total;
      this._updateHighScore();

      this.timeLeft = Math.min(
        this.levelInitialTime,
        this.timeLeft + this.config.timing.matchBonusSeconds
      );

      this._emit('onSound', isBomb ? 'bomb' : { type: 'match', combo: this.comboCount });
      if (!isBomb && this.comboCount >= 1) {
        this._emit('onCombo', {
          comboChain: this.comboCount + 1,
          bonus: scoreInfo.bonus,
          total: scoreInfo.total,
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
        shifted,
        autoShuffled,
        remaining,
      };
    }

    _handleLevelClear() {
      this._stopTimer();
      this.state = 'cleared';
      const remainSec = Math.max(0, Math.floor(this.timeLeft));
      const timeBonus = remainSec * this.config.scoring.clearTimeBonusPerSec;
      this.score += timeBonus;
      this._updateHighScore();

      const nextLevelParams = getLevelParams(
        this.difficultyId,
        this.level + 1,
        this.iconEntries.length,
        this.config
      );

      this._emit('onSound', 'clear');
      this._emitState();
      this._emit('onLevelClear', {
        level: this.level,
        difficultyId: this.difficultyId,
        difficultyLabel: getDifficultyConfig(this.difficultyId, this.config).label,
        score: this.score,
        levelGained: this.score - this.levelStartScore,
        elapsedSeconds: Math.round(this.elapsedSeconds),
        remainingSeconds: remainSec,
        timeBonus,
        highScore: this.highScore,
        nextLevelParams,
      });
    }

    _handleTimeOut() {
      this._stopTimer();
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
        this._saveStorage(this.config.storage.highScoreKey, this.highScore);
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
