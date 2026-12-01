/**
 * 渲染与动画模块（DOM 圆角卡片网格 + 高清 Canvas 连线与星星/爱心粒子层）。
 * - 负责自适应计算棋盘与方块缩放尺寸（适配桌面/手机、横竖屏）
 * - 绘制流畅的圆角拐点亮色连线动画与消除粒子效果
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.LLK = root.LLK || {};
    root.LLK.Renderer = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  class BoardRenderer {
    constructor({ stageEl, gridEl, canvasEl, onTileClick }) {
      this.stageEl = stageEl;
      this.gridEl = gridEl;
      this.canvasEl = canvasEl;
      this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
      this.onTileClick = onTileClick;

      this.rows = 8;
      this.cols = 10;
      this.tileEls = new Map(); // key: `${r},${c}` -> HTMLElement
      this.iconEntriesMap = new Map();
      this.loadedIconsMap = new Map();
      this.particles = [];
      this.activeLine = null;
      this.rafId = null;
      this.accentColor = '#ff4f8b';

      this._bindEvents();
    }

    _bindEvents() {
      if (this.gridEl) {
        this.gridEl.addEventListener('click', (e) => {
          const btn = e.target.closest('.tile');
          if (!btn || btn.classList.contains('tile--empty')) return;
          const r = Number(btn.dataset.r);
          const c = Number(btn.dataset.c);
          if (this.onTileClick) {
            this.onTileClick({ r, c });
          }
        });
      }

      if (typeof window !== 'undefined') {
        this._onResize = () => this.updateLayout();
        window.addEventListener('resize', this._onResize);
        window.addEventListener('orientationchange', this._onResize);
        const appEl = this.stageEl ? this.stageEl.closest('.app') : null;
        if (typeof ResizeObserver === 'function' && (appEl || this.stageEl)) {
          this._stageObserver = new ResizeObserver(() => this.updateLayout());
          this._stageObserver.observe(appEl || this.stageEl);
        }
      }
    }

    setIconAssets(iconEntries, loadedIconsMap) {
      this.iconEntriesMap = new Map(iconEntries.map((e) => [e.id, e]));
      this.loadedIconsMap = loadedIconsMap || new Map();
    }

    /**
     * 渲染完整棋盘 DOM。
     */
    renderBoard(grid, selected = null, hintedPair = null) {
      this.rows = grid.length - 2;
      this.cols = grid[0].length - 2;

      this.gridEl.style.setProperty('--cols', String(this.cols));
      this.gridEl.style.setProperty('--rows', String(this.rows));
      this.gridEl.innerHTML = '';
      this.tileEls.clear();

      const frag = document.createDocumentFragment();
      for (let r = 1; r <= this.rows; r++) {
        for (let c = 1; c <= this.cols; c++) {
          const val = grid[r][c];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tile';
          btn.dataset.r = String(r);
          btn.dataset.c = String(c);

          if (val === null) {
            btn.classList.add('tile--empty');
            btn.disabled = true;
            btn.setAttribute('aria-hidden', 'true');
            btn.tabIndex = -1;
          } else {
            btn.dataset.icon = String(val);
            btn.setAttribute('aria-label', `第${r}行第${c}列图案${val}`);
            this._fillTileContent(btn, val);
          }

          this.tileEls.set(`${r},${c}`, btn);
          frag.appendChild(btn);
        }
      }

      this.gridEl.appendChild(frag);
      this.updateSelection(selected);
      if (hintedPair) {
        this.showHint(hintedPair, 0);
      }
      this.updateLayout();
    }

    _fillTileContent(btn, iconId) {
      const entry = this.iconEntriesMap.get(iconId);
      if (entry && entry.src && this.loadedIconsMap.get(iconId) !== false) {
        const img = document.createElement('img');
        img.src = entry.src;
        img.alt = `图案 ${iconId}`;
        img.draggable = false;
        img.className = 'tile__img';
        img.onerror = () => {
          btn.innerHTML = `<span class="tile__fallback">${iconId}</span>`;
        };
        btn.appendChild(img);
      } else {
        const span = document.createElement('span');
        span.className = 'tile__fallback';
        span.textContent = String(iconId);
        btn.appendChild(span);
      }
    }

    getTileEl(pos) {
      if (!pos) return null;
      return this.tileEls.get(`${pos.r},${pos.c}`) || null;
    }

    updateSelection(selected) {
      for (const el of this.tileEls.values()) {
        el.classList.remove('tile--selected');
      }
      if (selected) {
        const el = this.getTileEl(selected);
        if (el && !el.classList.contains('tile--empty')) {
          el.classList.add('tile--selected');
        }
      }
    }

    clearHints() {
      for (const el of this.tileEls.values()) {
        el.classList.remove('tile--hint');
      }
    }

    showHint(pair) {
      this.clearHints();
      if (!pair) return;
      const elA = this.getTileEl(pair.a);
      const elB = this.getTileEl(pair.b);
      if (elA) elA.classList.add('tile--hint');
      if (elB) elB.classList.add('tile--hint');
    }

    shakeTile(pos, durationMs = 320) {
      const el = this.getTileEl(pos);
      if (!el) return;
      el.classList.remove('tile--shake');
      // 触发重排以重播 CSS 抖动动画
      void el.offsetWidth;
      el.classList.add('tile--shake');
      setTimeout(() => {
        el.classList.remove('tile--shake');
      }, durationMs);
    }

    /**
     * 自适应缩放：根据舞台可用宽高计算最佳单格尺寸，保证电脑宽屏饱满放大且一屏无滚动条、手机竖屏一屏完整展示。
     */
    updateLayout() {
      if (!this.stageEl || !this.gridEl || !this.canvasEl) return;

      const appEl = this.stageEl.closest('.app');
      const stageRect = this.stageEl.getBoundingClientRect();
      const appRect = appEl ? appEl.getBoundingClientRect() : stageRect;
      if (appRect.width <= 0 || appRect.height <= 0) return;

      const isPortrait = window.innerHeight > window.innerWidth;
      const isPhoneWidth = window.innerWidth <= 768 || (isPortrait && window.innerWidth <= 900);
      const isShortHeight = window.innerHeight <= 540;
      const isCompactDesktop = !isPhoneWidth && window.innerHeight <= 780;
      const isTallDesktop = !isPhoneWidth && window.innerHeight >= 980;

      // 桌面端 .board-stage 为居中聚拢模式 (flex: 0 1 auto)，直接用 .app 内高减去顶底栏与 gap 精准求取可用高度
      let availStageW = stageRect.width;
      let availStageH = stageRect.height;
      if (!isPhoneWidth && appEl) {
        const appStyle = window.getComputedStyle(appEl);
        const padX = (parseFloat(appStyle.paddingLeft) || 0) + (parseFloat(appStyle.paddingRight) || 0);
        const padY = (parseFloat(appStyle.paddingTop) || 0) + (parseFloat(appStyle.paddingBottom) || 0);
        const appGap = parseFloat(appStyle.rowGap || appStyle.gap) || 16;
        const topBarEl = appEl.querySelector('.top-bar');
        const bottomBarEl = appEl.querySelector('.bottom-bar');
        const topH = topBarEl ? topBarEl.getBoundingClientRect().height : 112;
        const bottomH = bottomBarEl ? bottomBarEl.getBoundingClientRect().height : 84;
        availStageW = Math.max(320, appRect.width - padX);
        availStageH = Math.max(200, appRect.height - padY - topH - bottomH - appGap * 2);
      }

      // 麻将牌保留均匀清爽间距，纵向留足 4px 粉杏底厚 + 2.5px 暖棕底框空间；桌面端略微紧凑以最大化牌面尺寸
      const gapX = isPhoneWidth ? 4 : isShortHeight ? 4 : isCompactDesktop ? 6 : 8;
      const gapY = isPhoneWidth ? 7 : isShortHeight ? 6 : isCompactDesktop ? 8 : isTallDesktop ? 11 : 9;
      const outerPad = isPhoneWidth ? 4 : isShortHeight ? 4 : isCompactDesktop ? 4 : 5;
      const bottomLipAllowance = isPhoneWidth ? 6 : 8;

      // 桌面宽屏适度收窄舞台与单格上限，避开四周背景猫咪并配合大号顶栏自动留足上下呼吸空间
      const maxDesktopStageW = isPhoneWidth ? availStageW : Math.min(availStageW, 840);
      const desktopVertReserve = isPhoneWidth ? 0 : isTallDesktop ? 20 : isCompactDesktop ? 6 : 12;
      const availW = Math.max(160, maxDesktopStageW - outerPad * 2 - gapX * (this.cols - 1));
      const availH = Math.max(140, availStageH - desktopVertReserve - outerPad * 2 - bottomLipAllowance - gapY * (this.rows - 1));

      const maxTile = isPhoneWidth ? 54 : isShortHeight ? 54 : 74;
      const minTile = 20;
      const tileSize = Math.max(
        minTile,
        Math.min(maxTile, Math.floor(Math.min(availW / this.cols, availH / this.rows)))
      );

      this.gridEl.style.setProperty('--tile-size', `${tileSize}px`);
      this.gridEl.style.setProperty('--tile-gap-x', `${gapX}px`);
      this.gridEl.style.setProperty('--tile-gap-y', `${gapY}px`);
      this.stageEl.style.setProperty('--board-outer-pad', `${outerPad}px`);

      // 计算棋盘自然宽度，并同步为顶栏 / 棋盘 / 底栏三者的统一等宽基准 --layout-width
      const naturalBoardW = this.cols * tileSize + (this.cols - 1) * gapX + outerPad * 2;
      if (appEl) {
        let targetW;
        if (isPhoneWidth) {
          targetW = Math.floor(stageRect.width);
        } else if (isShortHeight) {
          targetW = Math.min(Math.floor(availStageW), Math.max(760, naturalBoardW));
        } else {
          const minDesktopShell = Math.min(Math.floor(availStageW), 1240);
          const maxDesktopShell = Math.min(Math.floor(availStageW), 1280);
          targetW = Math.min(maxDesktopShell, Math.max(minDesktopShell, naturalBoardW));
        }
        appEl.style.setProperty('--layout-width', `${targetW}px`);
      }

      // 同步高清 Canvas 尺寸，使其完整覆盖棋盘与外圈连线区
      const frameEl = this.canvasEl.parentElement;
      if (frameEl) {
        const rect = frameEl.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.canvasEl.width = Math.max(1, Math.round(rect.width * dpr));
        this.canvasEl.height = Math.max(1, Math.round(rect.height * dpr));
        this.canvasEl.style.width = `${rect.width}px`;
        this.canvasEl.style.height = `${rect.height}px`;
        if (this.ctx) {
          this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
    }

    /**
     * 将逻辑坐标 (r, c)（包含 0 和 rows+1 / cols+1 外圈空位）换算为 Canvas 局部像素坐标。
     */
    cellToCanvasPoint(r, c) {
      const canvasRect = this.canvasEl.getBoundingClientRect();
      const firstEl = this.getTileEl({ r: 1, c: 1 });
      const lastEl = this.getTileEl({ r: this.rows, c: this.cols });
      if (!firstEl || !lastEl) return { x: 0, y: 0 };

      const firstRect = firstEl.getBoundingClientRect();
      const lastRect = lastEl.getBoundingClientRect();

      const stepX = this.cols > 1
        ? (lastRect.left - firstRect.left) / (this.cols - 1)
        : firstRect.width;
      const stepY = this.rows > 1
        ? (lastRect.top - firstRect.top) / (this.rows - 1)
        : firstRect.height;

      const baseX = firstRect.left + firstRect.width / 2 - canvasRect.left;
      const baseY = firstRect.top + firstRect.height / 2 - canvasRect.top;

      // 外圈连线落在卡片外侧与棋盘外框之间，避免超出画布
      const outerMarginX = Math.min(stepX * 0.62, Math.max(8, baseX - firstRect.width / 2 - 4) + firstRect.width / 2);
      const outerMarginY = Math.min(stepY * 0.62, Math.max(8, baseY - firstRect.height / 2 - 4) + firstRect.height / 2);

      let x;
      if (c === 0) {
        x = Math.max(6, baseX - outerMarginX);
      } else if (c === this.cols + 1) {
        x = Math.min(canvasRect.width - 6, baseX + (this.cols - 1) * stepX + outerMarginX);
      } else {
        x = baseX + (c - 1) * stepX;
      }

      let y;
      if (r === 0) {
        y = Math.max(6, baseY - outerMarginY);
      } else if (r === this.rows + 1) {
        y = Math.min(canvasRect.height - 6, baseY + (this.rows - 1) * stepY + outerMarginY);
      } else {
        y = baseY + (r - 1) * stepY;
      }

      return { x, y };
    }

    /**
     * 播放完整的“亮色圆角折线连线 → 方块缩小淡出 + 星星/爱心粒子”消除动画。
     */
    playMatchAnimation({ path, a, b, lineDurationMs = 280, vanishDurationMs = 260, particleCount = 14 }) {
      return new Promise((resolve) => {
        const elA = this.getTileEl(a);
        const elB = this.getTileEl(b);
        if (elA) elA.classList.add('tile--matching');
        if (elB) elB.classList.add('tile--matching');

        const pixelPoints = path && path.points
          ? path.points.map((p) => this.cellToCanvasPoint(p.r, p.c))
          : [this.cellToCanvasPoint(a.r, a.c), this.cellToCanvasPoint(b.r, b.c)];

        const now = performance.now();
        this.activeLine = {
          points: pixelPoints,
          startTime: now,
          duration: lineDurationMs,
        };
        this._ensureLoop();

        setTimeout(() => {
          this.activeLine = null;
          // 在两个方块中心迸发星星和爱心粒子
          const ptA = this.cellToCanvasPoint(a.r, a.c);
          const ptB = this.cellToCanvasPoint(b.r, b.c);
          this._spawnParticles(ptA.x, ptA.y, particleCount);
          this._spawnParticles(ptB.x, ptB.y, particleCount);
          this._ensureLoop();

          if (elA) {
            elA.classList.remove('tile--selected', 'tile--hint', 'tile--matching');
            elA.classList.add('tile--vanishing');
          }
          if (elB) {
            elB.classList.remove('tile--selected', 'tile--hint', 'tile--matching');
            elB.classList.add('tile--vanishing');
          }

          setTimeout(() => {
            resolve();
          }, vanishDurationMs);
        }, lineDurationMs);
      });
    }

    /**
     * 仅播放粒子迸发（用于炸弹道具无折线直接消除一对）。
     */
    playBombAnimation({ a, b, vanishDurationMs = 260, particleCount = 18 }) {
      return new Promise((resolve) => {
        const elA = this.getTileEl(a);
        const elB = this.getTileEl(b);
        const ptA = this.cellToCanvasPoint(a.r, a.c);
        const ptB = this.cellToCanvasPoint(b.r, b.c);
        this._spawnParticles(ptA.x, ptA.y, particleCount);
        this._spawnParticles(ptB.x, ptB.y, particleCount);
        this._ensureLoop();

        if (elA) elA.classList.add('tile--vanishing');
        if (elB) elB.classList.add('tile--vanishing');
        setTimeout(() => resolve(), vanishDurationMs);
      });
    }

    /**
     * 在消除位置弹出轻量飘字（如巴沙鱼幸运图案暴击 +30），不阻断操作、不影响布局。
     */
    spawnFloatingText(a, b, text) {
      if (!this.canvasEl || !this.canvasEl.parentElement) return;
      const frameEl = this.canvasEl.parentElement;
      const ptA = this.cellToCanvasPoint(a.r, a.c);
      const ptB = this.cellToCanvasPoint(b.r, b.c);
      const frameRect = frameEl.getBoundingClientRect();
      const rawX = (ptA.x + ptB.x) / 2;
      const rawY = Math.min(ptA.y, ptB.y) - 6;
      const clampedX = Math.max(76, Math.min(Math.max(76, frameRect.width - 76), rawX));
      const clampedY = Math.max(22, Math.min(Math.max(22, frameRect.height - 24), rawY));

      const tip = document.createElement('div');
      tip.className = 'lucky-crit-float';
      tip.textContent = text;
      tip.style.left = `${clampedX}px`;
      tip.style.top = `${clampedY}px`;
      frameEl.appendChild(tip);

      setTimeout(() => {
        if (tip.parentNode) {
          tip.parentNode.removeChild(tip);
        }
      }, 1150);
    }

    _spawnParticles(x, y, count) {
      // 日系手绘治愈风星星粒子爆散（暖金 + 珊瑚粉 + 奶油白 + 天蓝果冻）
      const total = Math.min(14, Math.max(9, Math.round(count * 0.95)));
      const palette = ['#FFE074', '#FA9687', '#FFFDF7', '#FFD0DC', '#A9E0F7', '#FFEC99'];
      for (let i = 0; i < total; i++) {
        const angle = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.42;
        const speed = 1.6 + Math.random() * 3.1;
        const shapeRoll = i % 3;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.15,
          size: shapeRoll === 2 ? 3.2 + Math.random() * 2.5 : 5.2 + Math.random() * 4.5,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.22,
          alpha: 1,
          decay: 0.024 + Math.random() * 0.014,
          shape: shapeRoll === 0 ? 'star' : shapeRoll === 1 ? 'sparkle' : 'dot',
          color: palette[i % palette.length],
        });
      }
    }

    _ensureLoop() {
      if (this.rafId !== null || typeof requestAnimationFrame !== 'function') return;
      const tick = (now) => {
        this._drawFrame(now);
        if (this.activeLine || this.particles.length > 0) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = null;
        }
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _drawFrame(now) {
      if (!this.ctx || !this.canvasEl) return;
      const cssW = parseFloat(this.canvasEl.style.width) || this.canvasEl.width;
      const cssH = parseFloat(this.canvasEl.style.height) || this.canvasEl.height;
      this.ctx.clearRect(0, 0, cssW, cssH);

      if (this.activeLine) {
        this._drawLinkLine(this.activeLine, now);
      }

      if (this.particles.length > 0) {
        this._updateAndDrawParticles();
      }
    }

    /**
     * 绘制暖金/粉白流光圆角折线动画 + 起终点四角星芒光点。
     */
    _drawLinkLine(line, now) {
      const ctx = this.ctx;
      const pts = line.points;
      if (!pts || pts.length < 2) return;

      const elapsed = now - line.startTime;
      const progress = Math.min(1, elapsed / Math.max(80, line.duration * 0.42));
      const drawPts = this._slicePolyline(pts, progress);
      if (drawPts.length < 2) return;

      const buildRoundedPath = () => {
        ctx.beginPath();
        ctx.moveTo(drawPts[0].x, drawPts[0].y);
        const cornerRadius = 13;
        for (let i = 1; i < drawPts.length - 1; i++) {
          const prev = drawPts[i - 1];
          const curr = drawPts[i];
          const next = drawPts[i + 1];
          const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
          const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
          const r = Math.min(cornerRadius, d1 / 2, d2 / 2);
          if (r > 0.5) {
            ctx.arcTo(curr.x, curr.y, next.x, next.y, r);
          } else {
            ctx.lineTo(curr.x, curr.y);
          }
        }
        const last = drawPts[drawPts.length - 1];
        ctx.lineTo(last.x, last.y);
      };

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const firstPt = drawPts[0];
      const lastPt = drawPts[drawPts.length - 1];
      const grad = ctx.createLinearGradient(firstPt.x, firstPt.y, lastPt.x, lastPt.y);
      grad.addColorStop(0, '#FFE074');
      grad.addColorStop(0.45, '#FFA596');
      grad.addColorStop(0.75, '#FFF1D0');
      grad.addColorStop(1, '#FA9687');

      // 1. 柔和暖桃金外圈光晕
      buildRoundedPath();
      ctx.strokeStyle = 'rgba(255, 198, 138, 0.44)';
      ctx.lineWidth = 16;
      ctx.shadowColor = 'rgba(255, 192, 118, 0.72)';
      ctx.shadowBlur = 16;
      ctx.stroke();

      // 2. 暖深棕轻外框（与手绘 UI 统一质感）
      buildRoundedPath();
      ctx.strokeStyle = 'rgba(92, 58, 33, 0.55)';
      ctx.lineWidth = 10;
      ctx.shadowBlur = 0;
      ctx.stroke();

      // 3. 暖金到粉白主折线光带
      buildRoundedPath();
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6.8;
      ctx.shadowColor = 'rgba(255, 224, 116, 0.7)';
      ctx.shadowBlur = 8;
      ctx.stroke();

      // 4. 动态高速流光段（粉白流光沿折线涌动）
      buildRoundedPath();
      ctx.setLineDash([18, 16]);
      ctx.lineDashOffset = -(elapsed * 0.22);
      ctx.strokeStyle = 'rgba(255, 253, 247, 0.96)';
      ctx.lineWidth = 3.2;
      ctx.shadowColor = '#FFFDF7';
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.setLineDash([]);

      // 5. 起点与终点暖金闪耀星芒
      const pulse = 1 + Math.sin(elapsed * 0.03) * 0.14;
      const endpoints = [firstPt, lastPt];
      for (const p of endpoints) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(pulse, pulse);
        ctx.shadowColor = 'rgba(255, 224, 116, 0.85)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#FFE57A';
        ctx.strokeStyle = '#5C3A21';
        ctx.lineWidth = 1.8;
        this._drawFourStar(ctx, 0, 0, 9.5, 3.6);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFDF7';
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _slicePolyline(pts, ratio) {
      if (ratio >= 1) return pts;
      let total = 0;
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        segs.push(len);
        total += len;
      }
      let remain = total * ratio;
      const out = [pts[0]];
      for (let i = 0; i < segs.length; i++) {
        if (remain >= segs[i]) {
          out.push(pts[i + 1]);
          remain -= segs[i];
        } else {
          const t = segs[i] > 0 ? remain / segs[i] : 0;
          out.push({
            x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
            y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
          });
          break;
        }
      }
      return out;
    }

    _updateAndDrawParticles() {
      const ctx = this.ctx;
      const alive = [];
      for (const p of this.particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy += 0.11;
        p.rotation += p.vRot;
        p.alpha -= p.decay;
        if (p.alpha <= 0) continue;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#5C3A21';
        ctx.lineWidth = 1.4;
        ctx.lineJoin = 'round';

        if (p.shape === 'star') {
          this._drawStar(ctx, 0, 0, 5, p.size, p.size * 0.48);
          ctx.fill();
          ctx.stroke();
        } else if (p.shape === 'sparkle') {
          this._drawFourStar(ctx, 0, 0, p.size * 1.05, p.size * 0.36);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        alive.push(p);
      }
      this.particles = alive;
    }

    _drawStar(ctx, cx, cy, spikes, outerR, innerR) {
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
      }
      ctx.closePath();
    }

    _drawFourStar(ctx, cx, cy, outerR, innerR) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (Math.PI / 4) * i - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
  }

  return { BoardRenderer };
});
