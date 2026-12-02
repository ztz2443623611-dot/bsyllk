/**
 * 游戏入口模块：串联独立主界面大厅（50 关 / 5 章节）、游戏内舞台、
 * 三档难度配置、合成音效 + 本地 BGM、渲染器与核心状态机。
 */
(function () {
  const {
    GAME_CONFIG,
    CHAPTERS,
    LEVELS,
    getDifficultyConfig,
    getDifficultyList,
    getChapterForLevel,
  } = window.LLK.Config;
  const IconLibrary = window.LLK.IconLibrary;
  const { SoundEngine } = window.LLK.Audio;
  const { BoardRenderer } = window.LLK.Renderer;
  const { GameController } = window.LLK.Game;
  const { GameUI } = window.LLK.UI;

  function loadStoredString(key, fallback) {
    try {
      const val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function saveStoredString(key, val) {
    try {
      window.localStorage.setItem(key, String(val));
    } catch (_err) {
      // 忽略隐私模式异常
    }
  }

  async function bootstrap() {
    const soundInitial = loadStoredString(GAME_CONFIG.storage.soundKey, 'true') !== 'false';
    const bgmCfg = GAME_CONFIG.bgm || { src: './bgm.mp3', volume: 0.26, feverPlaybackRate: 1.12 };
    const sound = new SoundEngine(soundInitial, {
      bgmSrc: bgmCfg.src,
      bgmVolume: bgmCfg.volume,
      feverPlaybackRate: bgmCfg.feverPlaybackRate,
    });

    const iconEntries = await IconLibrary.loadIconLibrary('./assets/icons.json');
    const loadedMap = await IconLibrary.preloadIcons(iconEntries);
    const difficultyList = getDifficultyList(GAME_CONFIG);

    let controller = null;
    let currentScreen = 'home'; // 'home' | 'game'
    let activeChapterId = 1;

    // 首次任意点击/按键即按浏览器策略柔和唤醒本地循环 BGM
    const unlockAudioOnce = () => {
      sound.unlockAndPlayBgm();
      window.removeEventListener('pointerdown', unlockAudioOnce, true);
      window.removeEventListener('keydown', unlockAudioOnce, true);
    };
    window.addEventListener('pointerdown', unlockAudioOnce, true);
    window.addEventListener('keydown', unlockAudioOnce, true);

    const renderer = new BoardRenderer({
      stageEl: document.getElementById('board-stage'),
      gridEl: document.getElementById('board-grid'),
      canvasEl: document.getElementById('fx-canvas'),
      onTileClick: (pos) => {
        if (controller) controller.handleTileClick(pos);
      },
    });
    renderer.setIconAssets(iconEntries, loadedMap);

    function refreshHomeLobby(autoFocusChapter = false) {
      if (!controller) return;
      const progress = controller.getProgress(controller.difficultyId);
      if (autoFocusChapter) {
        activeChapterId = getChapterForLevel(progress.unlockedLevel);
      }
      ui.renderHomeLobby({
        progress,
        difficulties: difficultyList,
        chapters: CHAPTERS,
        levels: LEVELS,
        activeChapterId,
        photoConfig: GAME_CONFIG.photo,
        onSelectDifficulty: (diffId) => {
          if (!controller || diffId === controller.difficultyId) return;
          sound.playSelect();
          controller.selectDifficultyOnly(diffId);
          refreshHomeLobby(true);
        },
        onResume: () => {
          if (!controller) return;
          sound.playSelect();
          enterGameScreen();
          if (!controller.tryRestoreSession(controller.difficultyId)) {
            controller.selectLevel(controller.unlockedLevel);
          }
          requestAnimationFrame(() => renderer.updateLayout());
        },
        onSelectChapter: (chId) => {
          sound.playSelect();
          activeChapterId = chId;
          refreshHomeLobby(false);
        },
        onSelectLevel: (lv, levelDef) => {
          if (!controller) return;
          sound.playSelect();
          enterGameScreen();
          if (controller.selectLevel(lv)) {
            requestAnimationFrame(() => renderer.updateLayout());
            if (levelDef && lv !== 1 && lv !== 5 && lv !== 11 && lv !== 15 && lv !== 50 && !levelDef.isRecovery && !levelDef.isSprint) {
              ui.showToast(`第 ${lv} 关 · ${levelDef.name}（${levelDef.shapeName}）`, 1800);
            }
          }
        },
      });
    }

    function enterHomeScreen({ saveCurrent = true } = {}) {
      ui.hideModal();
      if (saveCurrent && controller) {
        controller.pauseForLobby();
      }
      sound.setFeverMode(false);
      currentScreen = 'home';
      ui.showScreen('home');
      refreshHomeLobby(true);
    }

    function enterGameScreen() {
      currentScreen = 'game';
      ui.showScreen('game');
      requestAnimationFrame(() => {
        renderer.updateLayout();
        ui._syncDifficultySlider(true);
      });
    }

    const ui = new GameUI({
      onToggleSound: () => {
        const next = !sound.isEnabled();
        sound.setEnabled(next);
        saveStoredString(GAME_CONFIG.storage.soundKey, next);
        ui.updateSoundButton(next);
        if (next) {
          sound.unlockAndPlayBgm();
          sound.playSelect();
        }
      },
      onGoHome: () => {
        if (!controller || controller.isAnimating) return;
        sound.playSelect();
        enterHomeScreen({ saveCurrent: true });
      },
      onToggleShiftMode: () => {
        if (!controller) return;
        const autoStart = GAME_CONFIG.levels.autoShiftStartLevel || 11;
        if (controller.level >= autoStart) {
          ui.showToast(`第 ${autoStart} 关起已自动启用方块平移模式`, GAME_CONFIG.animation.toastDurationMs);
          return;
        }
        const next = !controller.shiftModeEnabled;
        controller.setShiftModeEnabled(next);
        ui.showToast(
          next
            ? '已开启方块平移模式（第 3 关起提前生效）'
            : `已关闭手动平移模式（第 ${autoStart} 关起仍会自动开启）`,
          GAME_CONFIG.animation.toastDurationMs
        );
      },
      onRestart: () => {
        if (!controller) return;
        ui.hideModal();
        controller.restartLevel();
        ui.showToast(`已重新开始第 ${controller.level} 关`, 1500);
      },
      onHint: () => {
        if (controller) controller.useHint();
      },
      onShuffle: () => {
        if (controller) controller.useShuffle();
      },
      onBomb: () => {
        if (controller) controller.useBomb();
      },
      onTogglePause: () => {
        if (controller) controller.togglePause();
      },
      onRequestDifficulty: (targetDiffId) => {
        if (!controller || targetDiffId === controller.difficultyId) return;
        const targetDiff = getDifficultyConfig(targetDiffId, GAME_CONFIG);
        const wasPlaying = controller.state === 'playing';
        if (wasPlaying) {
          controller._stopTimer();
        }
        ui.showDifficultyConfirmModal(targetDiff, {
          onConfirm: () => {
            controller.setDifficulty(targetDiff.id);
            ui.showToast(`已切换至${targetDiff.label}难度`, 1800);
          },
          onCancel: () => {
            if (wasPlaying && controller.state === 'playing') {
              controller._startTimer();
            }
          },
        });
      },
      onSecretAutoSolve: () => {
        if (!controller) return;
        if (currentScreen !== 'game' || controller.state !== 'playing') {
          ui.showToast('请先进入任意关卡再启动优雅自动消哦', 2000);
          return;
        }
        ui.hideSecretPanel(true);
        controller.startAutoSolve(120);
        ui.showToast('⚡ 优雅自动消已启动！', 1600);
      },
      onSecretToggleFreeze: () => {
        if (!controller) return;
        const next = !controller.cheats.freezeTime;
        controller.setFreezeTime(next);
        ui.showToast(next ? '⏳ 本关时间已冻结' : '⏳ 已恢复倒计时', 1600);
      },
      onSecretToggleXray: () => {
        if (!controller) return;
        const next = !controller.cheats.xrayHint;
        controller.setXrayHint(next);
        ui.showToast(next ? '👁️ 透视眼已开启' : '👁️ 透视眼已关闭', 1600);
      },
      onSecretRefillItems: () => {
        if (!controller) return;
        controller.refillItems();
      },
      onSecretToggleInfinite: () => {
        if (!controller) return;
        const next = !controller.cheats.infiniteItems;
        controller.setInfiniteItems(next);
        ui.showToast(next ? '🎒 无限道具已开启' : '🎒 无限道具已关闭', 1600);
      },
      onSecretUnlockAll: () => {
        if (!controller) return;
        controller.unlockAllLevels();
        if (currentScreen === 'home') {
          refreshHomeLobby(false);
        }
      },
    });

    controller = new GameController({
      config: GAME_CONFIG,
      callbacks: {
        onBoardChange: ({ grid, selected, hint }) => {
          renderer.renderBoard(grid, selected, hint);
        },
        onSelectionChange: (selected) => {
          renderer.updateSelection(selected);
        },
        onHintChange: (hint) => {
          if (hint) {
            renderer.showHint(hint);
          } else {
            renderer.clearHints();
          }
        },
        onMismatch: ({ second }) => {
          renderer.shakeTile(second, GAME_CONFIG.animation.shakeDurationMs);
        },
        onAnimateMatch: ({ a, b, path, fast }) => {
          return renderer.playMatchAnimation({
            a,
            b,
            path,
            lineDurationMs: fast ? 70 : GAME_CONFIG.animation.lineDurationMs,
            vanishDurationMs: fast ? 55 : GAME_CONFIG.animation.vanishDurationMs,
            particleCount: fast ? 8 : GAME_CONFIG.animation.particleCount,
          });
        },
        onAnimateBomb: ({ a, b }) => {
          return renderer.playBombAnimation({
            a,
            b,
            vanishDurationMs: GAME_CONFIG.animation.vanishDurationMs,
            particleCount: GAME_CONFIG.animation.particleCount + 4,
          });
        },
        onCombo: ({ comboChain, bonus, isFever }) => {
          ui.showCombo(comboChain, bonus, GAME_CONFIG.animation.comboDisplayMs, { isFever });
        },
        onFeverChange: (isFever) => {
          sound.setFeverMode(isFever);
        },
        onLuckyMatch: ({ a, b, bonus }) => {
          renderer.spawnFloatingText(a, b, `🐟 巴沙鱼暴击 +${bonus}`);
        },
        onToast: (msg) => {
          const dur = typeof msg === 'string' && msg.startsWith('已自动续上：')
            ? 2000
            : GAME_CONFIG.animation.toastDurationMs;
          ui.showToast(msg, dur);
        },
        onStateChange: (snapshot) => {
          ui.updateState(snapshot);
        },
        onTimerTick: (snapshot) => {
          ui.updateTimer(snapshot);
        },
        onLevelClear: (info) => {
          ui.showLevelClearModal(info, {
            onNextLevel: () => controller.nextLevel(),
            onGoHome: () => enterHomeScreen({ saveCurrent: false }),
            onReplayLevel: () => controller.restartLevel(),
          });
        },
        onGameOver: (info) => {
          ui.showGameOverModal(info, {
            onRestartLevel: () => controller.restartLevel(),
            onGoHome: () => enterHomeScreen({ saveCurrent: false }),
          });
        },
        onSound: (ev) => {
          if (!ev) return;
          if (typeof ev === 'object' && ev.type === 'match') {
            sound.playMatch(ev.combo);
            return;
          }
          switch (ev) {
            case 'select': sound.playSelect(); break;
            case 'deselect': sound.playDeselect(); break;
            case 'error': sound.playError(); break;
            case 'hint': sound.playHint(); break;
            case 'shuffle': sound.playShuffle(); break;
            case 'bomb': sound.playBomb(); break;
            case 'clear': sound.playLevelClear(); break;
            case 'gameover': sound.playGameOver(); break;
            case 'tick': sound.playTimeTick(); break;
            default: break;
          }
        },
      },
    });

    // ---- 隐形暗号呼出「老板专属特权面板」：1.5s 内连点名牌 7 次 OR 键盘盲敲 bsynb ----
    const toggleSecretPanel = () => {
      if (!controller) return;
      if (ui.isSecretPanelOpen()) {
        ui.hideSecretPanel(true);
        return;
      }
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate([22, 30, 22]);
        }
      } catch (_err) {
        // 忽略不支持震动的设备
      }
      sound.playHint();
      const wasPlaying = currentScreen === 'game' && controller.state === 'playing';
      if (wasPlaying) {
        controller._stopTimer();
      }
      ui.showSecretPanel(controller.cheats, {
        onClose: () => {
          if (wasPlaying && currentScreen === 'game' && controller.state === 'playing') {
            controller._startTimer();
          }
        },
      });
    };

    const tapTargets = [
      document.querySelector('.lobby-brand'),
      document.querySelector('.top-bar__brand'),
    ].filter(Boolean);
    let secretTapTimes = [];
    for (const target of tapTargets) {
      target.addEventListener('click', () => {
        const now = Date.now();
        secretTapTimes = secretTapTimes.filter((t) => now - t <= 1500);
        secretTapTimes.push(now);
        if (secretTapTimes.length >= 7) {
          secretTapTimes = [];
          toggleSecretPanel();
        }
      });
    }

    let secretKeyBuffer = '';

    // 快捷键支持（Esc 关闭特权面板 / 盲敲 bsynb 呼出 / 游戏内空格暂停、H 提示、R 重排）
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.code === 'Escape' && ui.isSecretPanelOpen()) {
        e.preventDefault();
        ui.hideSecretPanel(true);
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && typeof e.key === 'string' && /^[a-z]$/i.test(e.key)) {
        secretKeyBuffer = (secretKeyBuffer + e.key.toLowerCase()).slice(-5);
        if (secretKeyBuffer === 'bsynb') {
          secretKeyBuffer = '';
          e.preventDefault();
          toggleSecretPanel();
          return;
        }
      }
      if (ui.isSecretPanelOpen() || currentScreen !== 'game') return;
      if (e.code === 'Space') {
        e.preventDefault();
        controller.togglePause();
      } else if (e.key === 'h' || e.key === 'H') {
        controller.useHint();
      } else if (e.key === 'r' || e.key === 'R') {
        controller.useShuffle();
      }
    });

    // 页面切后台 / 锁屏时自动暂停 BGM 并静默保存精确残局；回前台自动恢复 BGM
    const flushSession = () => {
      if (controller && currentScreen === 'game') {
        controller.saveSession();
      }
    };
    window.addEventListener('pagehide', () => {
      flushSession();
      sound.handleVisibilityChange(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        flushSession();
        sound.handleVisibilityChange(true);
      } else {
        sound.handleVisibilityChange(false);
      }
    });

    ui.renderPhoto(GAME_CONFIG.photo);
    ui.renderLogo(GAME_CONFIG.logo);
    ui.renderDifficultySwitcher(difficultyList, controller.difficultyId);
    ui.updateSoundButton(sound.isEnabled());

    // 启动初始化档案，默认展示独立主界面大厅（不强制直接跳进残局，通过大厅顶部快捷卡一键续玩）
    controller.setIconLibrary(iconEntries, {
      rows: GAME_CONFIG.board.defaultRows,
      cols: GAME_CONFIG.board.defaultCols,
      autoStart: false,
    });
    enterHomeScreen({ saveCurrent: false });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (currentScreen === 'game') renderer.updateLayout();
      }).catch(() => {});
    }

    window.__LLK_APP__ = {
      controller,
      renderer,
      ui,
      sound,
      iconEntries,
      enterHomeScreen,
      enterGameScreen,
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
