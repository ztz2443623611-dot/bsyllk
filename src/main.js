/**
 * 游戏入口模块：串联统一图案库、三档难度配置、渲染器、合成音效、界面与核心状态机。
 */
(function () {
  const {
    GAME_CONFIG,
    getDifficultyConfig,
    getDifficultyList,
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
    const sound = new SoundEngine(soundInitial);

    const iconEntries = await IconLibrary.loadIconLibrary('./assets/icons.json');
    const loadedMap = await IconLibrary.preloadIcons(iconEntries);
    const difficultyList = getDifficultyList(GAME_CONFIG);

    let controller = null;

    const renderer = new BoardRenderer({
      stageEl: document.getElementById('board-stage'),
      gridEl: document.getElementById('board-grid'),
      canvasEl: document.getElementById('fx-canvas'),
      onTileClick: (pos) => {
        if (controller) controller.handleTileClick(pos);
      },
    });
    renderer.setIconAssets(iconEntries, loadedMap);

    const ui = new GameUI({
      onToggleSound: () => {
        const next = !sound.isEnabled();
        sound.setEnabled(next);
        saveStoredString(GAME_CONFIG.storage.soundKey, next);
        ui.updateSoundButton(next);
        if (next) sound.playSelect();
      },
      onToggleShiftMode: () => {
        if (!controller) return;
        if (controller.level >= GAME_CONFIG.levels.autoShiftStartLevel) {
          ui.showToast('第 10 关起已自动启用方块平移模式', GAME_CONFIG.animation.toastDurationMs);
          return;
        }
        const next = !controller.shiftModeEnabled;
        controller.setShiftModeEnabled(next);
        ui.showToast(
          next
            ? '已开启方块平移模式（第 3 关起提前生效）'
            : '已关闭手动平移模式（第 10 关起仍会自动开启）',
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
      onOpenLevelSelect: () => {
        if (!controller || controller.isAnimating) return;
        const wasPlaying = controller.state === 'playing';
        if (wasPlaying) {
          controller._stopTimer();
        }
        ui.showLevelSelectModal(controller.getProgress(), GAME_CONFIG.boardShapes, {
          onSelectLevel: (lv, shapeName) => {
            ui.hideModal();
            if (controller.selectLevel(lv)) {
              sound.playSelect();
              ui.showToast(`已进入第 ${lv} 关 · ${shapeName}`, 1800);
            }
          },
          onClose: () => {
            if (wasPlaying && controller.state === 'playing') {
              controller._startTimer();
            }
          },
        });
      },
      onRequestDifficulty: (targetDiffId) => {
        if (!controller || targetDiffId === controller.difficultyId) return;
        ui.hideLevelSelectModal(false);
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
        onAnimateMatch: ({ a, b, path }) => {
          return renderer.playMatchAnimation({
            a,
            b,
            path,
            lineDurationMs: GAME_CONFIG.animation.lineDurationMs,
            vanishDurationMs: GAME_CONFIG.animation.vanishDurationMs,
            particleCount: GAME_CONFIG.animation.particleCount,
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
            onReplayLevel: () => controller.restartLevel(),
          });
        },
        onGameOver: (info) => {
          ui.showGameOverModal(info, {
            onRestartLevel: () => controller.restartLevel(),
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

    // 快捷键支持（Esc 关闭选关面板、空格暂停、H 提示、R 重排）
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.code === 'Escape' && ui.isLevelSelectOpen()) {
        e.preventDefault();
        ui.hideLevelSelectModal(true);
        return;
      }
      if (ui.isLevelSelectOpen()) return;
      if (e.code === 'Space') {
        e.preventDefault();
        controller.togglePause();
      } else if (e.key === 'h' || e.key === 'H') {
        controller.useHint();
      } else if (e.key === 'r' || e.key === 'R') {
        controller.useShuffle();
      }
    });

    // 页面隐藏或关闭前静默补充保存一次当前精确倒计时与棋盘进度
    const flushSession = () => {
      if (controller) controller.saveSession();
    };
    window.addEventListener('pagehide', flushSession);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushSession();
    });

    ui.renderPhoto(GAME_CONFIG.photo);
    ui.renderLogo(GAME_CONFIG.logo);
    ui.renderDifficultySwitcher(difficultyList, controller.difficultyId);
    ui.updateSoundButton(sound.isEnabled());

    controller.setIconLibrary(iconEntries, {
      rows: GAME_CONFIG.board.defaultRows,
      cols: GAME_CONFIG.board.defaultCols,
      restoreSession: true,
    });

    // 确保字体与图片到位后重新测算棋盘尺寸，最大化填充剩余空间
    requestAnimationFrame(() => renderer.updateLayout());
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => renderer.updateLayout()).catch(() => {});
    }

    window.__LLK_APP__ = { controller, renderer, ui, sound, iconEntries };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
