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
        homeScreen: document.getElementById('home-screen'),
        gameScreen: document.getElementById('game-screen'),
        homeBrandPhoto: document.getElementById('home-brand-photo'),
        homeSoundBtn: document.getElementById('btn-home-sound'),
        homeDiffSwitcher: document.getElementById('home-difficulty-switcher'),
        homeStatCleared: document.getElementById('home-stat-cleared'),
        homeStatStars: document.getElementById('home-stat-stars'),
        homeStatBest: document.getElementById('home-stat-best'),
        homeResumeCard: document.getElementById('home-resume-card'),
        homeResumeDetail: document.getElementById('home-resume-detail'),
        homeChapterTabs: document.getElementById('home-chapter-tabs'),
        homeChapterDesc: document.getElementById('home-chapter-desc'),
        homeChapterStars: document.getElementById('home-chapter-stars'),
        homeLevelGrid: document.getElementById('home-level-grid'),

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

        homeBtn: document.getElementById('btn-home'),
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

        secretBackdrop: document.getElementById('secret-panel-backdrop'),
        secretCloseBtn: document.getElementById('secret-panel-close'),
        secretAutoSolveBtn: document.getElementById('secret-btn-autosolve'),
        secretFreezeBtn: document.getElementById('secret-toggle-freeze'),
        secretXrayBtn: document.getElementById('secret-toggle-xray'),
        secretRefillBtn: document.getElementById('secret-btn-refill'),
        secretInfiniteBtn: document.getElementById('secret-toggle-infinite'),
        secretUnlockAllBtn: document.getElementById('secret-btn-unlock-all'),
      };

      this._modalPrimaryAction = null;
      this._modalSecondaryAction = null;
      this._homeResumeHandler = null;
      this._secretCloseCallback = null;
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
      if (this.els.homeBtn) {
        this.els.homeBtn.innerHTML = Icons.getIcon('home');
      }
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
      bind(this.els.homeSoundBtn, 'onToggleSound');
      bind(this.els.homeBtn, 'onGoHome');
      bind(this.els.shiftToggleBtn, 'onToggleShiftMode');
      bind(this.els.restartBtn, 'onRestart');
      bind(this.els.hintBtn, 'onHint');
      bind(this.els.shuffleBtn, 'onShuffle');
      bind(this.els.bombBtn, 'onBomb');
      bind(this.els.pauseBtn, 'onTogglePause');
      bind(this.els.resumeBtn, 'onTogglePause');
      bind(this.els.levelBadge, 'onGoHome');
      bind(this.els.bestLevelBadge, 'onGoHome');

      if (this.els.homeResumeCard) {
        this.els.homeResumeCard.addEventListener('click', () => {
          if (typeof this._homeResumeHandler === 'function') {
            this._homeResumeHandler();
          }
        });
      }

      if (this.els.secretCloseBtn) {
        this.els.secretCloseBtn.addEventListener('click', () => this.hideSecretPanel(true));
      }
      if (this.els.secretBackdrop) {
        this.els.secretBackdrop.addEventListener('click', (e) => {
          if (e.target === this.els.secretBackdrop) this.hideSecretPanel(true);
        });
      }
      bind(this.els.secretAutoSolveBtn, 'onSecretAutoSolve');
      bind(this.els.secretFreezeBtn, 'onSecretToggleFreeze');
      bind(this.els.secretXrayBtn, 'onSecretToggleXray');
      bind(this.els.secretRefillBtn, 'onSecretRefillItems');
      bind(this.els.secretInfiniteBtn, 'onSecretToggleInfinite');
      bind(this.els.secretUnlockAllBtn, 'onSecretUnlockAll');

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
      if (!Icons) return;
      const buttons = [this.els.soundBtn, this.els.homeSoundBtn].filter(Boolean);
      for (const btn of buttons) {
        btn.innerHTML = Icons.getIcon(enabled ? 'soundOn' : 'soundOff');
        btn.classList.toggle('is-muted', !enabled);
        btn.setAttribute('aria-pressed', String(enabled));
        btn.setAttribute('data-tooltip', enabled ? '音乐与音效：已开启' : '音乐与音效：已静音');
      }
    }

    showScreen(screenName) {
      const isHome = screenName === 'home';
      if (this.els.homeScreen) {
        this.els.homeScreen.classList.toggle('is-hidden', !isHome);
      }
      if (this.els.gameScreen) {
        this.els.gameScreen.classList.toggle('is-hidden', isHome);
      }
    }

    /**
     * 渲染独立主界面 / 50 关章节选关大厅（含难度切换、统计栏、一键续玩卡、5 章节 Tab 与 10 关大卡片）。
     */
    renderHomeLobby({
      progress,
      difficulties,
      chapters,
      levels,
      activeChapterId,
      photoConfig,
      onSelectDifficulty,
      onResume,
      onSelectChapter,
      onSelectLevel,
    }) {
      // 1. 头像贴纸
      if (this.els.homeBrandPhoto && !this.els.homeBrandPhoto.dataset.hydrated) {
        this.els.homeBrandPhoto.dataset.hydrated = '1';
        if (photoConfig && photoConfig.src) {
          const img = document.createElement('img');
          img.className = 'brand-photo__img';
          img.src = photoConfig.src;
          img.alt = photoConfig.alt || '巴沙鱼头像';
          if (photoConfig.objectPosition) img.style.objectPosition = photoConfig.objectPosition;
          img.onerror = () => {
            this.els.homeBrandPhoto.innerHTML = Icons ? Icons.getIcon('fishPlaceholder') : '';
          };
          this.els.homeBrandPhoto.appendChild(img);
        } else if (Icons) {
          this.els.homeBrandPhoto.innerHTML = Icons.getIcon('fishPlaceholder');
        }
      }

      // 2. 难度切换条
      if (this.els.homeDiffSwitcher && Array.isArray(difficulties)) {
        this.els.homeDiffSwitcher.innerHTML = '';
        for (const diff of difficulties) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lobby-diff-btn';
          if (diff.id === progress.difficultyId) btn.classList.add('is-active');
          btn.textContent = diff.label;
          btn.setAttribute('role', 'tab');
          btn.setAttribute('aria-selected', String(diff.id === progress.difficultyId));
          btn.addEventListener('click', () => {
            if (typeof onSelectDifficulty === 'function') onSelectDifficulty(diff.id);
          });
          this.els.homeDiffSwitcher.appendChild(btn);
        }
      }

      // 3. 进度统计条
      if (this.els.homeStatCleared) {
        this.els.homeStatCleared.textContent = `已通关 ${progress.clearedCount}/${progress.totalLevels}`;
      }
      if (this.els.homeStatStars) {
        this.els.homeStatStars.textContent = `★ ${progress.totalStars}/${progress.maxStars}`;
      }
      if (this.els.homeStatBest) {
        this.els.homeStatBest.textContent = `最高分 ${progress.bestScore}`;
      }

      // 4. 一键续玩卡片
      this._homeResumeHandler = onResume || null;
      if (this.els.homeResumeCard) {
        const saved = progress.savedSession;
        if (saved) {
          this.els.homeResumeCard.classList.remove('is-hidden');
          if (this.els.homeResumeDetail) {
            const extra = saved.isNextLevelStart
              ? `第 ${saved.level} 关 · ${saved.levelName}（待开启）· 得分 ${saved.score}`
              : `第 ${saved.level} 关 · ${saved.levelName} · 得分 ${saved.score} · 剩 ${saved.remainingPairs} 对`;
            this.els.homeResumeDetail.textContent = extra;
          }
        } else {
          this.els.homeResumeCard.classList.add('is-hidden');
        }
      }

      // 5. 5 大主题章节 Tab
      const chapterList = Array.isArray(chapters) ? chapters : [];
      const levelList = Array.isArray(levels) ? levels : [];
      const unlockedLevel = Math.max(1, Number(progress.unlockedLevel) || 1);
      const clearedSet = new Set(Array.isArray(progress.clearedLevels) ? progress.clearedLevels : []);
      const starMap = progress.levelStars || {};
      const activeCh = chapterList.find((c) => c.id === activeChapterId) || chapterList[0];

      if (this.els.homeChapterTabs) {
        this.els.homeChapterTabs.innerHTML = '';
        for (const ch of chapterList) {
          const tab = document.createElement('button');
          tab.type = 'button';
          tab.className = 'lobby-chapter-tab';
          if (activeCh && ch.id === activeCh.id) tab.classList.add('is-active');
          const chLocked = unlockedLevel < ch.range[0];
          if (chLocked) tab.classList.add('is-locked');
          tab.setAttribute('role', 'tab');
          tab.setAttribute('aria-selected', String(Boolean(activeCh && ch.id === activeCh.id)));
          tab.innerHTML =
            `<span class="lobby-chapter-tab__num">${ch.label}</span>` +
            `<span class="lobby-chapter-tab__name">${ch.title}</span>`;
          tab.addEventListener('click', () => {
            if (typeof onSelectChapter === 'function') onSelectChapter(ch.id);
          });
          this.els.homeChapterTabs.appendChild(tab);
        }
      }

      // 6. 当前章节说明 & 星数
      const chapterLevels = activeCh
        ? levelList.filter((lv) => lv.chapterId === activeCh.id)
        : levelList.slice(0, 10);
      let chStars = 0;
      for (const lv of chapterLevels) {
        chStars += Number(starMap[String(lv.level)] || 0);
      }
      if (this.els.homeChapterDesc && activeCh) {
        this.els.homeChapterDesc.textContent = `${activeCh.label} · ${activeCh.title}：${activeCh.subtitle}`;
      }
      if (this.els.homeChapterStars) {
        this.els.homeChapterStars.textContent = `★ ${chStars}/${chapterLevels.length * 3}`;
      }

      // 7. 10 关大网格卡片
      if (this.els.homeLevelGrid) {
        this.els.homeLevelGrid.innerHTML = '';
        const frag = document.createDocumentFragment();
        for (const item of chapterLevels) {
          const lv = item.level;
          const isUnlocked = lv <= unlockedLevel;
          const isCleared = clearedSet.has(lv);
          const isLatest = lv === unlockedLevel && !isCleared;
          const earnedStars = Number(starMap[String(lv)] || 0);

          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'lobby-level-card';
          if (isUnlocked) card.classList.add('lobby-level-card--unlocked');
          else card.classList.add('lobby-level-card--locked');
          if (isCleared) card.classList.add('lobby-level-card--cleared');
          if (isLatest) card.classList.add('lobby-level-card--latest');
          card.setAttribute('role', 'listitem');

          const numStr = String(lv).padStart(2, '0');
          const tagsHtml = (item.tags || [])
            .slice(0, 2)
            .map((t) => `<span class="lobby-tag lobby-tag--${t === '回血' ? 'heal' : t === '冲刺' ? 'sprint' : t === '终章' ? 'finale' : 'shift'}">${t}</span>`)
            .join('');
          const starsHtml = isUnlocked
            ? `<div class="lobby-level-card__stars" aria-label="${earnedStars} 星">${[1, 2, 3]
                .map((n) => `<span class="lobby-star ${n <= earnedStars ? 'is-filled' : ''}">★</span>`)
                .join('')}</div>`
            : `<div class="lobby-level-card__lock">🔒 未解锁</div>`;

          card.innerHTML =
            `<div class="lobby-level-card__head">` +
              `<span class="lobby-level-card__num">${numStr}</span>` +
              `<span class="lobby-level-card__tags">${tagsHtml}</span>` +
            `</div>` +
            `<div class="lobby-level-card__name">${item.name}</div>` +
            `<div class="lobby-level-card__shape">${item.shapeName}</div>` +
            starsHtml;

          card.addEventListener('click', () => {
            if (!isUnlocked) {
              card.classList.remove('level-card--shake');
              void card.offsetWidth;
              card.classList.add('level-card--shake');
              this.showToast(`先通关第 ${Math.max(1, lv - 1)} 关解锁哦`, 2000);
              return;
            }
            if (typeof onSelectLevel === 'function') onSelectLevel(lv, item);
          });
          frag.appendChild(card);
        }
        this.els.homeLevelGrid.appendChild(frag);
      }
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
            ? '平移模式：第11关起已自动开启'
            : snapshot.shiftModeEnabled
              ? '平移模式：开（第3关起生效）'
              : '平移模式：关（第11关起自动开启）'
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

      const isInf = Boolean(snapshot.cheats && snapshot.cheats.infiniteItems);
      if (this.els.hintCount) this.els.hintCount.textContent = isInf ? '∞' : String(snapshot.items.hint);
      if (this.els.shuffleCount) this.els.shuffleCount.textContent = isInf ? '∞' : String(snapshot.items.shuffle);
      if (this.els.bombCount) this.els.bombCount.textContent = isInf ? '∞' : String(snapshot.items.bomb);

      const playing = snapshot.state === 'playing';
      const paused = snapshot.state === 'paused';
      if (this.els.hintBtn) this.els.hintBtn.disabled = !playing || (!isInf && snapshot.items.hint <= 0);
      if (this.els.shuffleBtn) this.els.shuffleBtn.disabled = !playing || (!isInf && snapshot.items.shuffle <= 0);
      if (this.els.bombBtn) this.els.bombBtn.disabled = !playing || (!isInf && snapshot.items.bomb <= 0);

      if (snapshot.cheats) {
        this.syncSecretPanelState(snapshot.cheats);
      }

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
     * 过关弹窗：按剩余时间比例展示 1~3 星、巴沙鱼趣味评语与返回主页/下一关；第 50 关展示全通关荣誉结算。
     */
    showLevelClearModal(info, { onNextLevel, onGoHome, onReplayLevel }) {
      const stars = Math.max(1, Math.min(3, Number(info.stars) || 1));
      const starsHtml = Icons
        ? `<div class="modal-stars" aria-label="评级 ${stars} 星">` +
            [1, 2, 3]
              .map((n) => (n <= stars ? Icons.getIcon('starFilled') : Icons.getIcon('starOutline')))
              .join('') +
          `</div>`
        : '';

      if (info.isAllClearedFinale) {
        const trophyHtml = Icons
          ? `<div class="modal-emblem">${Icons.getIcon('trophy')}</div>${starsHtml}`
          : starsHtml;
        this._showModal({
          visualHtml: trophyHtml,
          title: '🏆 巴沙鱼全通关荣誉结算！',
          subtitle: `恭喜称霸${info.difficultyLabel}难度全部 50 关！已解锁全图鉴自由重玩`,
          nextPreviewText: `本难度累计收集 ★ ${info.totalStars}/${info.maxStars} · 已通关 ${info.clearedCount}/${info.totalLevels} 关`,
          stats: [
            { label: '最终总分', value: `${info.score}` },
            { label: `${info.difficultyLabel}最高`, value: `${info.highScore}` },
            { label: '本关星级', value: `${stars} 星` },
            { label: '剩余时间奖励', value: `+${info.timeBonus}` },
          ],
          primaryText: '返回主界面',
          onPrimary: onGoHome,
          secondaryText: '重玩第 50 关',
          onSecondary: onReplayLevel,
        });
        return;
      }

      const nextP = info.nextLevelParams;
      let nextPreviewText = '';
      if (nextP) {
        const shapeNote = nextP.shapeName ? `${nextP.shapeName} · ` : '';
        const shiftNote = nextP.autoShift && info.level < 11 ? ' · 开启方块平移' : '';
        const recoveryNote = nextP.isRecovery ? ' · 巴沙鱼回血局' : '';
        const sprintNote = nextP.isSprint ? ' · 紧凑冲刺局' : '';
        nextPreviewText = `下一关：第 ${nextP.level} 关 ${shapeNote}${nextP.iconKinds} 种图案 / ${nextP.timeSeconds} 秒${shiftNote}${recoveryNote}${sprintNote}`;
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
        secondaryText: '返回主页',
        onSecondary: onGoHome,
      });
    }

    showGameOverModal(info, { onRestartLevel, onGoHome }) {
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
        primaryText: '重试本关',
        onPrimary: onRestartLevel,
        secondaryText: '返回主页',
        onSecondary: onGoHome,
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

    syncSecretPanelState(cheats = {}) {
      const updateSwitch = (el, on, onLabel, offLabel) => {
        if (!el) return;
        el.classList.toggle('is-on', Boolean(on));
        el.setAttribute('aria-checked', String(Boolean(on)));
        el.textContent = on ? onLabel : offLabel;
      };
      updateSwitch(this.els.secretFreezeBtn, cheats.freezeTime, '已开启', '关闭');
      updateSwitch(this.els.secretXrayBtn, cheats.xrayHint, '已开启', '关闭');
      updateSwitch(this.els.secretInfiniteBtn, cheats.infiniteItems, '无限:开', '无限:关');
    }

    isSecretPanelOpen() {
      return Boolean(
        this.els.secretBackdrop &&
        this.els.secretBackdrop.classList.contains('is-visible')
      );
    }

    showSecretPanel(cheats = {}, { onClose } = {}) {
      if (!this.els.secretBackdrop) return;
      this.syncSecretPanelState(cheats);
      this._secretCloseCallback = typeof onClose === 'function' ? onClose : null;
      this.els.secretBackdrop.classList.add('is-visible');
      this.els.secretBackdrop.setAttribute('aria-hidden', 'false');
    }

    hideSecretPanel(invokeCloseCallback = false) {
      if (this.els.secretBackdrop) {
        this.els.secretBackdrop.classList.remove('is-visible');
        this.els.secretBackdrop.setAttribute('aria-hidden', 'true');
      }
      const cb = this._secretCloseCallback;
      this._secretCloseCallback = null;
      if (invokeCloseCallback && typeof cb === 'function') {
        cb();
      }
    }
  }

  return { GameUI, formatTime };
});
