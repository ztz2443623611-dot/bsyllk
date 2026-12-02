/**
 * 界面交互与视图管理模块（全站统一 SVG 图标、无 emoji、无主题切换）：
 * - 大号圆形贴纸照片（含小鱼 SVG 降级）与大号贴纸风文字 Logo + 副标题
 * - 三档难度分段选择器（简单 / 普通 / 困难，带平滑滑块与切换确认弹窗）
 * - 顶部圆形图标按钮、底部统一 SVG 道具栏、突出得分与高对比度进度条
 * - 边缘矢量漂浮装饰、Combo 上浮提示、统一风格过关（含下一关预览）/ 失败 / 暂停弹窗
 */
(function (root, factory) {
  let Icons;
  if (typeof module === 'object' && module.exports) {
    Icons = require('./icons.js');
    module.exports = factory(Icons);
  } else {
    root.LLK = root.LLK || {};
    Icons = root.LLK.Icons;
    root.LLK.UI = factory(Icons);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function (Icons) {
  const SHIFT_LABELS = {
    left: '向左平移',
    right: '向右平移',
    down: '向下平移',
    up: '向上平移',
  };

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  class GameUI {
    constructor(handlers = {}) {
      this.handlers = handlers;
      this.toastTimer = null;
      this.comboTimer = null;
      this.lastDisplayedScore = 0;

      this.els = {
        decorations: document.getElementById('bg-decorations'),
        brandPhoto: document.getElementById('brand-photo'),
        brandLogo: document.getElementById('brand-logo'),
        brandTagline: document.getElementById('brand-tagline'),

        levelBadge: document.getElementById('level-badge'),
        bestLevelBadge: document.getElementById('best-level-badge'),
        remainBadge: document.getElementById('remain-badge'),
        kindsBadge: document.getElementById('kinds-badge'),
        shiftBadge: document.getElementById('shift-badge'),
        difficultySwitcher: document.getElementById('difficulty-switcher'),

        shiftToggleBtn: document.getElementById('btn-shift-mode'),
        soundBtn: document.getElementById('btn-sound'),
        restartBtn: document.getElementById('btn-restart'),

        hintBtn: document.getElementById('btn-hint'),
        hintCount: document.getElementById('count-hint'),
        shuffleBtn: document.getElementById('btn-shuffle'),
        shuffleCount: document.getElementById('count-shuffle'),
        bombBtn: document.getElementById('btn-bomb'),
        bombCount: document.getElementById('count-bomb'),
        pauseBtn: document.getElementById('btn-pause'),
        pauseBtnIcon: document.getElementById('pause-btn-icon'),
        pauseBtnLabel: document.getElementById('pause-btn-label'),
        pauseVeil: document.getElementById('pause-veil'),
        pauseVeilIcon: document.getElementById('pause-veil-icon'),
        resumeBtn: document.getElementById('btn-resume'),

        scoreVal: document.getElementById('score-val'),
        highScoreVal: document.getElementById('highscore-val'),
        timerWrap: document.getElementById('timer-wrap'),
        timerFill: document.getElementById('timer-fill'),
        timerText: document.getElementById('timer-text'),

        comboBanner: document.getElementById('combo-banner'),
        boardFrame: document.querySelector('.board-frame'),
        toast: document.getElementById('toast'),

        modalBackdrop: document.getElementById('modal-backdrop'),
        modalVisual: document.getElementById('modal-visual'),
        modalTitle: document.getElementById('modal-title'),
        modalSubtitle: document.getElementById('modal-subtitle'),
        modalNextPreview: document.getElementById('modal-next-preview'),
        modalStats: document.getElementById('modal-stats'),
        modalPrimaryBtn: document.getElementById('modal-btn-primary'),
        modalSecondaryBtn: document.getElementById('modal-btn-secondary'),

        levelSelectBackdrop: document.getElementById('level-select-backdrop'),
        levelSelectSubtitle: document.getElementById('level-select-subtitle'),
        levelSelectGrid: document.getElementById('level-select-grid'),
        levelSelectCloseBtn: document.getElementById('level-select-close'),
      };

      this._modalPrimaryAction = null;
      this._modalSecondaryAction = null;
      this._levelSelectCloseCallback = null;
      this._diffButtons = [];
      this._diffSlider = null;

      this._hydrateStaticIcons();
      this._renderEdgeDecorations();
      this._bindButtons();

      if (typeof window !== 'undefined') {
        const scheduleInstantSync = () => requestAnimationFrame(() => this._syncDifficultySlider(true));
        window.addEventListener('resize', scheduleInstantSync);
        window.addEventListener('orientationchange', scheduleInstantSync);
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(scheduleInstantSync).catch(() => {});
        }
        if (typeof ResizeObserver === 'function' && this.els.difficultySwitcher) {
          this._diffResizeObserver = new ResizeObserver(scheduleInstantSync);
          this._diffResizeObserver.observe(this.els.difficultySwitcher);
        }
      }
    }

    _hydrateStaticIcons() {
      if (!Icons) return;
      document.querySelectorAll('[data-icon]').forEach((el) => {
        const name = el.getAttribute('data-icon');
        el.innerHTML = Icons.getIcon(name);
      });
      if (this.els.shiftToggleBtn) {
        this.els.shiftToggleBtn.innerHTML = Icons.getIcon('shift');
      }
      if (this.els.restartBtn) {
        this.els.restartBtn.innerHTML = Icons.getIcon('restart');
      }
      if (this.els.pauseVeilIcon) {
        this.els.pauseVeilIcon.innerHTML = Icons.getIcon('pause');
      }
    }

    _bindButtons() {
      const bind = (el, fnName) => {
        if (!el) return;
        el.addEventListener('click', () => {
          if (this.handlers[fnName]) this.handlers[fnName]();
        });
      };

      bind(this.els.soundBtn, 'onToggleSound');
      bind(this.els.shiftToggleBtn, 'onToggleShiftMode');
      bind(this.els.restartBtn, 'onRestart');
      bind(this.els.hintBtn, 'onHint');
      bind(this.els.shuffleBtn, 'onShuffle');
      bind(this.els.bombBtn, 'onBomb');
      bind(this.els.pauseBtn, 'onTogglePause');
      bind(this.els.resumeBtn, 'onTogglePause');
      bind(this.els.levelBadge, 'onOpenLevelSelect');
      bind(this.els.bestLevelBadge, 'onOpenLevelSelect');

      if (this.els.levelSelectCloseBtn) {
        this.els.levelSelectCloseBtn.addEventListener('click', () => {
          this.hideLevelSelectModal(true);
        });
      }
      if (this.els.levelSelectBackdrop) {
        this.els.levelSelectBackdrop.addEventListener('click', (e) => {
          if (e.target === this.els.levelSelectBackdrop) {
            this.hideLevelSelectModal(true);
          }
        });
      }

      if (this.els.modalPrimaryBtn) {
        this.els.modalPrimaryBtn.addEventListener('click', () => {
          const fn = this._modalPrimaryAction;
          this.hideModal();
          if (fn) fn();
        });
      }
      if (this.els.modalSecondaryBtn) {
        this.els.modalSecondaryBtn.addEventListener('click', () => {
          const fn = this._modalSecondaryAction;
          this.hideModal();
          if (fn) fn();
        });
      }
    }

    /**
     * 渲染左上角大号圆形贴纸照片（找不到图片时自动降级为浅粉圆底 + 简洁小鱼 SVG）。
     */
    renderPhoto(photoConfig) {
      const wrap = this.els.brandPhoto;
      if (!wrap) return;
      if (!photoConfig || photoConfig.enabled === false) {
        wrap.innerHTML = '';
        wrap.style.display = 'none';
        return;
      }

      wrap.style.display = '';
      const rootStyle = document.documentElement.style;
      if (photoConfig.desktopSize) {
        rootStyle.setProperty('--photo-size-desktop', `${photoConfig.desktopSize}px`);
      }
      if (photoConfig.compactDesktopSize) {
        rootStyle.setProperty('--photo-size-compact-desktop', `${photoConfig.compactDesktopSize}px`);
      }
      if (photoConfig.mobileSize) {
        rootStyle.setProperty('--photo-size-mobile', `${photoConfig.mobileSize}px`);
      }
      if (photoConfig.landscapeSize) {
        rootStyle.setProperty('--photo-size-landscape', `${photoConfig.landscapeSize}px`);
      }
      if (typeof photoConfig.tiltDeg === 'number') {
        rootStyle.setProperty('--photo-tilt', `${photoConfig.tiltDeg}deg`);
      }

      const showPlaceholder = () => {
        wrap.classList.add('brand-photo--placeholder');
        wrap.innerHTML = Icons ? Icons.getIcon('fishPlaceholder') : '';
      };

      if (!photoConfig.src) {
        showPlaceholder();
        return;
      }

      wrap.classList.remove('brand-photo--placeholder');
      wrap.innerHTML = '';
      const img = document.createElement('img');
      img.className = 'brand-photo__img';
      img.src = photoConfig.src;
      img.alt = photoConfig.alt || '头像';
      img.draggable = false;
      if (photoConfig.objectPosition) {
        img.style.objectPosition = photoConfig.objectPosition;
      }
      img.onerror = showPlaceholder;
      wrap.appendChild(img);
    }

    /**
     * 根据配置渲染大号贴纸风文字 Logo、BASA FISH 胶囊与淡雅副标题。
     */
    renderLogo(logoConfig) {
      const container = this.els.brandLogo;
      if (!container) return;
      if (!logoConfig || logoConfig.enabled === false || !logoConfig.text) {
        container.innerHTML = '';
        container.style.display = 'none';
        return;
      }

      container.style.display = '';
      container.setAttribute('aria-label', logoConfig.text);

      const rootStyle = document.documentElement.style;
      if (logoConfig.desktopFontSize) {
        rootStyle.setProperty('--logo-size-desktop', `${logoConfig.desktopFontSize}px`);
      }
      if (logoConfig.compactDesktopFontSize) {
        rootStyle.setProperty('--logo-size-compact-desktop', `${logoConfig.compactDesktopFontSize}px`);
      }
      if (logoConfig.mobileFontSize) {
        rootStyle.setProperty('--logo-size-mobile', `${logoConfig.mobileFontSize}px`);
      }
      if (logoConfig.landscapeFontSize) {
        rootStyle.setProperty('--logo-size-landscape', `${logoConfig.landscapeFontSize}px`);
      }
      if (logoConfig.gradientStart) rootStyle.setProperty('--logo-grad-start', logoConfig.gradientStart);
      if (logoConfig.gradientMid) rootStyle.setProperty('--logo-grad-mid', logoConfig.gradientMid);
      if (logoConfig.gradientEnd) rootStyle.setProperty('--logo-grad-end', logoConfig.gradientEnd);
      if (logoConfig.strokeColor) rootStyle.setProperty('--logo-stroke-color', logoConfig.strokeColor);
      if (logoConfig.strokeWidth !== undefined) {
        rootStyle.setProperty('--logo-stroke-width', `${logoConfig.strokeWidth}px`);
      }
      if (logoConfig.hardShadowColor) {
        rootStyle.setProperty('--logo-hard-shadow', logoConfig.hardShadowColor);
      }
      if (logoConfig.badgeBg) rootStyle.setProperty('--logo-badge-bg', logoConfig.badgeBg);
      if (logoConfig.badgeText) rootStyle.setProperty('--logo-badge-text', logoConfig.badgeText);

      const safeText = escapeHtml(logoConfig.text);
      const badgeHtml = logoConfig.subtitle
        ? `<span class="brand-logo__badge">${escapeHtml(logoConfig.subtitle)}</span>`
        : '';

      const sparkleSvg = Icons ? Icons.getIcon('sparkle') : '';
      const sparklesHtml = logoConfig.showSparkles !== false && sparkleSvg
        ? `<span class="brand-logo__sparkle brand-logo__sparkle--a" aria-hidden="true">${sparkleSvg}</span>` +
          `<span class="brand-logo__sparkle brand-logo__sparkle--b" aria-hidden="true">${sparkleSvg}</span>`
        : '';

      container.innerHTML =
        `<div class="brand-logo__sticker">` +
          sparklesHtml +
          `<span class="brand-logo__text" data-text="${safeText}">${safeText}</span>` +
        `</div>` +
        badgeHtml;

      const tagline = logoConfig.tagline || '萌趣连连看';
      if (this.els.brandTagline) {
        this.els.brandTagline.textContent = tagline;
        this.els.brandTagline.setAttribute('data-text', tagline);
      }
      document.title = `${tagline} · ${logoConfig.text}`;
    }

    /**
     * 渲染三档难度分段选择器（简单 / 普通 / 困难），带平滑滑块动画。
     */
    renderDifficultySwitcher(difficulties, activeDiffId) {
      const container = this.els.difficultySwitcher;
      if (!container) return;
      container.innerHTML = '';

      const slider = document.createElement('span');
      slider.className = 'difficulty-switcher__slider';
      slider.setAttribute('aria-hidden', 'true');
      container.appendChild(slider);
      this._diffSlider = slider;

      this._diffButtons = difficulties.map((diff) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.role = 'tab';
        const active = diff.id === activeDiffId;
        btn.className = 'diff-btn' + (active ? ' is-active' : '');
        btn.setAttribute('aria-selected', String(active));
        btn.textContent = diff.label;
        btn.dataset.diffId = diff.id;
        btn.addEventListener('click', () => {
          if (this.handlers.onRequestDifficulty) {
            this.handlers.onRequestDifficulty(diff.id);
          }
        });
        container.appendChild(btn);
        return btn;
      });

      requestAnimationFrame(() => this._syncDifficultySlider());
    }

    setActiveDifficulty(diffId) {
      this._diffButtons.forEach((b) => {
        const active = b.dataset.diffId === diffId;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      requestAnimationFrame(() => this._syncDifficultySlider());
    }

    _syncDifficultySlider(instant = false) {
      if (!this._diffSlider || !this._diffButtons.length || !this.els.difficultySwitcher) return;
      const activeBtn = this._diffButtons.find((b) => b.classList.contains('is-active'));
      if (!activeBtn) return;
      const x = activeBtn.offsetLeft;
      const w = activeBtn.offsetWidth;
      if (w <= 0) return;

      if (instant) {
        this._diffSlider.style.transition = 'none';
      }
      this._diffSlider.style.width = `${w}px`;
      this._diffSlider.style.transform = `translate3d(${x}px, 0, 0)`;
      if (instant) {
        void this._diffSlider.offsetWidth;
        this._diffSlider.style.transition = '';
      }
    }

    /**
     * 全屏手绘插画背景已自带丰富场景元素，保持边缘容器清爽避免叠加杂乱。
     */
    _renderEdgeDecorations() {
      const container = this.els.decorations;
      if (!container) return;
      container.innerHTML = '';
    }

    updateSoundButton(enabled) {
      const btn = this.els.soundBtn;
      if (!btn || !Icons) return;
      btn.innerHTML = Icons.getIcon(enabled ? 'soundOn' : 'soundOff');
      btn.classList.toggle('is-muted', !enabled);
      btn.setAttribute('aria-pressed', String(enabled));
      btn.setAttribute('data-tooltip', enabled ? '音效：已开启' : '音效：已静音');
    }

    updateState(snapshot) {
      this.setActiveDifficulty(snapshot.difficultyId);

      if (this.els.levelBadge) {
        const shapeSuffix = snapshot.shapeName ? ` · ${snapshot.shapeName}` : '';
        this.els.levelBadge.textContent = `第 ${snapshot.level} 关${shapeSuffix} ▾`;
      }
      if (this.els.bestLevelBadge) {
        const unlocked = Math.max(1, Number(snapshot.unlockedLevel) || 1);
        this.els.bestLevelBadge.textContent = `最高第 ${unlocked} 关`;
      }
      if (this.els.remainBadge) {
        this.els.remainBadge.textContent = `剩余 ${snapshot.remainingPairs} 对`;
      }
      if (this.els.kindsBadge) {
        this.els.kindsBadge.textContent = `${snapshot.iconKinds} 种图案`;
      }

      if (this.els.shiftBadge) {
        if (snapshot.shiftDirection) {
          this.els.shiftBadge.textContent = SHIFT_LABELS[snapshot.shiftDirection] || '方块平移';
          this.els.shiftBadge.classList.remove('is-hidden');
        } else {
          this.els.shiftBadge.classList.add('is-hidden');
        }
      }

      if (this.els.shiftToggleBtn) {
        const shiftOn = snapshot.shiftModeEnabled || snapshot.isAutoShift;
        this.els.shiftToggleBtn.classList.toggle('is-active', shiftOn);
        this.els.shiftToggleBtn.setAttribute('aria-pressed', String(shiftOn));
        this.els.shiftToggleBtn.setAttribute(
          'data-tooltip',
          snapshot.isAutoShift
            ? '平移模式：第10关起已自动开启'
            : snapshot.shiftModeEnabled
              ? '平移模式：开（第3关起生效）'
              : '平移模式：关（第10关起自动开启）'
        );
      }

      if (this.els.scoreVal) {
        const nextScore = snapshot.score;
        this.els.scoreVal.textContent = String(nextScore);
        if (nextScore > this.lastDisplayedScore) {
          this.els.scoreVal.classList.remove('is-pop');
          void this.els.scoreVal.offsetWidth;
          this.els.scoreVal.classList.add('is-pop');
        }
        this.lastDisplayedScore = nextScore;
      }

      if (this.els.highScoreVal) {
        this.els.highScoreVal.textContent = String(snapshot.highScore);
      }

      if (this.els.hintCount) this.els.hintCount.textContent = String(snapshot.items.hint);
      if (this.els.shuffleCount) this.els.shuffleCount.textContent = String(snapshot.items.shuffle);
      if (this.els.bombCount) this.els.bombCount.textContent = String(snapshot.items.bomb);

      const playing = snapshot.state === 'playing';
      const paused = snapshot.state === 'paused';
      if (this.els.hintBtn) this.els.hintBtn.disabled = !playing || snapshot.items.hint <= 0;
      if (this.els.shuffleBtn) this.els.shuffleBtn.disabled = !playing || snapshot.items.shuffle <= 0;
      if (this.els.bombBtn) this.els.bombBtn.disabled = !playing || snapshot.items.bomb <= 0;

      if (this.els.pauseBtn) {
        this.els.pauseBtn.disabled = !playing && !paused;
      }
      if (this.els.pauseBtnIcon && Icons) {
        this.els.pauseBtnIcon.innerHTML = Icons.getIcon(paused ? 'play' : 'pause');
      }
      if (this.els.pauseBtnLabel) {
        this.els.pauseBtnLabel.textContent = paused ? '继续' : '暂停';
      }

      if (this.els.pauseVeil) {
        this.els.pauseVeil.classList.toggle('is-visible', paused);
      }

      this.updateTimer(snapshot);
    }

    updateTimer(snapshot) {
      if (this.els.timerFill) {
        const pct = Math.max(0, Math.min(100, snapshot.timeRatio * 100));
        this.els.timerFill.style.width = `${pct.toFixed(2)}%`;
      }
      if (this.els.timerText) {
        this.els.timerText.textContent = formatTime(snapshot.timeLeft);
      }
      if (this.els.timerWrap) {
        this.els.timerWrap.classList.toggle(
          'is-danger',
          snapshot.state === 'playing' && snapshot.isLowTime
        );
      }
      if (this.els.boardFrame) {
        this.els.boardFrame.classList.toggle(
          'board-frame--fever',
          snapshot.state === 'playing' && Boolean(snapshot.isFever)
        );
      }
    }

    showCombo(comboChain, bonus, durationMs = 1100, { isFever = false } = {}) {
      const el = this.els.comboBanner;
      if (!el) return;
      const bonusHtml = bonus > 0 ? `<span class="combo-banner__bonus">+${bonus}</span>` : '';
      const feverHtml = isFever ? `<span class="combo-banner__fever">🔥 狂热 ×1.5</span>` : '';
      el.innerHTML =
        `<span class="combo-banner__title">Combo ×${comboChain}</span>` +
        bonusHtml +
        feverHtml;
      el.classList.toggle('combo-banner--fever', Boolean(isFever));
      el.classList.remove('is-active');
      void el.offsetWidth;
      el.classList.add('is-active');
      if (this.comboTimer) clearTimeout(this.comboTimer);
      this.comboTimer = setTimeout(() => {
        el.classList.remove('is-active');
      }, durationMs);
    }

    showToast(message, durationMs = 2500) {
      if (!this.els.toast) return;
      this.els.toast.textContent = message;
      this.els.toast.classList.add('is-visible');
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.els.toast.classList.remove('is-visible');
      }, durationMs);
    }

    _buildBashayuCommentary(info) {
      const remainSec = typeof info.remainingSeconds === 'number' ? info.remainingSeconds : 0;
      const remainRatio = typeof info.remainingRatio === 'number' ? info.remainingRatio : 0;
      const maxCombo = typeof info.maxComboChain === 'number' ? info.maxComboChain : 0;
      const luckyHits = typeof info.luckyHits === 'number' ? info.luckyHits : 0;
      const feverCount = typeof info.feverCount === 'number' ? info.feverCount : 0;

      if (remainSec < 15) {
        return '惊险压哨过关！巴沙鱼心跳都快蹦出水面啦 🐟💨';
      }
      if (maxCombo >= 8) {
        return `最高 ${maxCombo} 连击！巴沙鱼为你疯狂打 Call 🔥`;
      }
      if (remainRatio > 0.5) {
        return '半场速通！这手速连巴沙鱼都游不过你 🐟⚡';
      }
      if (luckyHits >= 2) {
        return `连中 ${luckyHits} 次巴沙鱼暴击，今日欧皇非你莫属 ✨`;
      }
      if (feverCount >= 1) {
        return '狂热连击稳稳拿下，巴沙鱼直呼内行 😎';
      }
      return '稳扎稳打完美清空，巴沙鱼送你一朵小红花 🌸';
    }

    /**
     * 过关弹窗：展示星级、得分/用时/时间奖励、巴沙鱼趣味评语，以及「下一关：N 种图案 / M 秒」预览。
     */
    showLevelClearModal(info, { onNextLevel, onReplayLevel }) {
      const stars = info.remainingSeconds >= 90 ? 3 : info.remainingSeconds >= 40 ? 2 : 1;
      const starsHtml = Icons
        ? `<div class="modal-stars" aria-label="评级 ${stars} 星">` +
            [1, 2, 3]
              .map((n) => (n <= stars ? Icons.getIcon('starFilled') : Icons.getIcon('starOutline')))
              .join('') +
          `</div>`
        : '';

      const nextP = info.nextLevelParams;
      let nextPreviewText = '';
      if (nextP) {
        const shapeNote = nextP.shapeName ? `${nextP.shapeName} · ` : '';
        const shiftNote = nextP.autoShift && info.level < 10 ? ' · 自动开启方块平移' : '';
        const recoveryNote = nextP.isRecovery ? ' · 巴沙鱼回血局' : '';
        nextPreviewText = `下一关：${shapeNote}${nextP.iconKinds} 种图案 / ${nextP.timeSeconds} 秒${shiftNote}${recoveryNote}`;
      }

      const commentary = this._buildBashayuCommentary(info);

      this._showModal({
        visualHtml: starsHtml,
        title: `第 ${info.level} 关 过关啦`,
        subtitle: `${info.difficultyLabel}难度 · ${commentary}`,
        nextPreviewText,
        stats: [
          { label: '当前总分', value: `${info.score}` },
          { label: '本关用时', value: `${info.elapsedSeconds} 秒` },
          { label: '剩余时间奖励', value: `+${info.timeBonus}` },
          { label: `${info.difficultyLabel}最高`, value: `${info.highScore}` },
        ],
        primaryText: '下一关',
        onPrimary: onNextLevel,
        secondaryText: '重玩本关',
        onSecondary: onReplayLevel,
      });
    }

    showGameOverModal(info, { onRestartLevel }) {
      const clockHtml = Icons
        ? `<div class="modal-emblem modal-emblem--danger">${Icons.getIcon('clock')}</div>`
        : '';

      this._showModal({
        visualHtml: clockHtml,
        title: '时间到啦',
        subtitle: `第 ${info.level} 关还差 ${info.remainingPairs} 对就清空，再来一局吧`,
        nextPreviewText: '',
        stats: [
          { label: '本局得分', value: `${info.score}` },
          { label: '历史最高', value: `${info.highScore}` },
        ],
        primaryText: '重新开始本关',
        onPrimary: onRestartLevel,
        secondaryText: null,
        onSecondary: null,
      });
    }

    /**
     * 切换难度确认弹窗（避免误触丢进度）。
     */
    showDifficultyConfirmModal(targetDiff, { onConfirm, onCancel }) {
      const iconHtml = Icons
        ? `<div class="modal-emblem modal-emblem--berry">${Icons.getIcon('restart')}</div>`
        : '';

      this._showModal({
        visualHtml: iconHtml,
        title: `切换到${targetDiff.label}难度？`,
        subtitle: '切换难度将重置当前进度，从第 1 关重新开始',
        nextPreviewText: `第 1 关：${targetDiff.startKinds} 种图案 / ${targetDiff.startTime} 秒`,
        stats: [],
        primaryText: '确认切换',
        onPrimary: onConfirm,
        secondaryText: '取消',
        onSecondary: onCancel,
      });
    }

    _showModal({
      visualHtml,
      title,
      subtitle,
      nextPreviewText,
      stats,
      primaryText,
      onPrimary,
      secondaryText,
      onSecondary,
    }) {
      if (!this.els.modalBackdrop) return;
      this.els.modalVisual.innerHTML = visualHtml || '';
      this.els.modalTitle.textContent = title;
      this.els.modalSubtitle.textContent = subtitle;

      if (this.els.modalNextPreview) {
        if (nextPreviewText) {
          this.els.modalNextPreview.textContent = nextPreviewText;
          this.els.modalNextPreview.classList.remove('is-hidden');
        } else {
          this.els.modalNextPreview.textContent = '';
          this.els.modalNextPreview.classList.add('is-hidden');
        }
      }

      if (stats && stats.length > 0) {
        this.els.modalStats.style.display = '';
        this.els.modalStats.innerHTML = stats
          .map(
            (st) =>
              `<div class="modal-stat">
                <div class="modal-stat__label">${st.label}</div>
                <div class="modal-stat__val">${st.value}</div>
              </div>`
          )
          .join('');
      } else {
        this.els.modalStats.innerHTML = '';
        this.els.modalStats.style.display = 'none';
      }

      this.els.modalPrimaryBtn.textContent = primaryText;
      this._modalPrimaryAction = onPrimary;

      if (secondaryText) {
        this.els.modalSecondaryBtn.textContent = secondaryText;
        this.els.modalSecondaryBtn.style.display = '';
        this._modalSecondaryAction = onSecondary;
      } else {
        this.els.modalSecondaryBtn.style.display = 'none';
        this._modalSecondaryAction = null;
      }

      this.els.modalBackdrop.classList.add('is-visible');
    }

    hideModal() {
      if (this.els.modalBackdrop) {
        this.els.modalBackdrop.classList.remove('is-visible');
      }
    }

    /**
     * 打开选关浮层弹窗（展示第 1 ~ max(15, unlockedLevel) 关，支持已解锁自由选关与未解锁提示）。
     */
    showLevelSelectModal(progress, boardShapes, { onSelectLevel, onClose } = {}) {
      const backdrop = this.els.levelSelectBackdrop;
      const grid = this.els.levelSelectGrid;
      if (!backdrop || !grid) return;

      const unlockedLevel = Math.max(1, Number(progress.unlockedLevel) || 1);
      const currentLevel = Math.max(1, Number(progress.currentLevel) || 1);
      const clearedSet = new Set(Array.isArray(progress.clearedLevels) ? progress.clearedLevels : []);
      const shapes = Array.isArray(boardShapes) ? boardShapes : [];
      const totalToShow = Math.max(15, unlockedLevel);

      if (this.els.levelSelectSubtitle) {
        this.els.levelSelectSubtitle.textContent =
          `${progress.difficultyLabel}难度 · 已解锁至第 ${unlockedLevel} 关（最高分 ${progress.bestScore}）`;
      }

      this._levelSelectCloseCallback = typeof onClose === 'function' ? onClose : null;
      grid.innerHTML = '';

      const frag = document.createDocumentFragment();
      for (let lv = 1; lv <= totalToShow; lv++) {
        const shape = shapes.length > 0 ? shapes[(lv - 1) % shapes.length] : null;
        const shapeName = shape ? shape.name : '经典棋盘';
        const isUnlocked = lv <= unlockedLevel;
        const isCleared = clearedSet.has(lv);
        const isCurrent = lv === currentLevel;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'level-card';
        if (isUnlocked) card.classList.add('level-card--unlocked');
        else card.classList.add('level-card--locked');
        if (isCleared) card.classList.add('level-card--cleared');
        if (isCurrent) card.classList.add('level-card--current');
        card.setAttribute('role', 'listitem');
        card.setAttribute('aria-label', `第 ${lv} 关 ${shapeName}${isUnlocked ? (isCleared ? ' 已通关' : ' 已解锁') : ' 未解锁'}`);

        const badgeText = !isUnlocked
          ? '🔒 未解锁'
          : isCleared
            ? '已通关'
            : isCurrent
              ? '进行中'
              : '可挑战';

        card.innerHTML =
          `<span class="level-card__badge">${badgeText}</span>` +
          `<span class="level-card__num">第 ${lv} 关</span>` +
          `<span class="level-card__shape">${shapeName}</span>`;

        card.addEventListener('click', () => {
          if (!isUnlocked) {
            card.classList.remove('level-card--shake');
            void card.offsetWidth;
            card.classList.add('level-card--shake');
            this.showToast('先通关上一关再解锁哦', 2000);
            return;
          }
          this.hideLevelSelectModal(false);
          if (typeof onSelectLevel === 'function') {
            onSelectLevel(lv, shapeName);
          }
        });

        frag.appendChild(card);
      }

      grid.appendChild(frag);
      backdrop.classList.add('is-visible');
    }

    isLevelSelectOpen() {
      return Boolean(
        this.els.levelSelectBackdrop &&
        this.els.levelSelectBackdrop.classList.contains('is-visible')
      );
    }

    hideLevelSelectModal(invokeCloseCallback = false) {
      if (this.els.levelSelectBackdrop) {
        this.els.levelSelectBackdrop.classList.remove('is-visible');
      }
      const cb = this._levelSelectCloseCallback;
      this._levelSelectCloseCallback = null;
      if (invokeCloseCallback && typeof cb === 'function') {
        cb();
      }
    }
  }

  return { GameUI, formatTime };
});
