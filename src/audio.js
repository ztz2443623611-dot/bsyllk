/**
 * Web Audio API 合成音效模块（不依赖任何外部音频文件）。
 * 在用户首次交互时懒初始化 AudioContext，避免浏览器自动播放策略报错。
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.LLK = root.LLK || {};
    root.LLK.Audio = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  class SoundEngine {
    constructor(enabled = true, { bgmSrc = './bgm.mp3', bgmVolume = 0.26, feverPlaybackRate = 1.12 } = {}) {
      this.enabled = Boolean(enabled);
      this.ctx = null;
      this.masterGain = null;

      // 本地背景音乐（BGM）控制
      this.bgmSrc = bgmSrc;
      this.bgmVolume = typeof bgmVolume === 'number' ? Math.max(0, Math.min(1, bgmVolume)) : 0.26;
      this.feverPlaybackRate = typeof feverPlaybackRate === 'number' ? feverPlaybackRate : 1.12;
      this.bgm = null;
      this.bgmUnlocked = false;
      this.bgmPausedByVisibility = false;
      this.isFever = false;
    }

    _ensureBgm() {
      if (this.bgm || typeof window === 'undefined' || typeof window.Audio !== 'function') {
        return this.bgm;
      }
      try {
        const audio = new window.Audio(this.bgmSrc);
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = this.bgmVolume;
        this._applyPreservesPitch(audio);
        this.bgm = audio;
      } catch (_err) {
        this.bgm = null;
      }
      return this.bgm;
    }

    _applyPreservesPitch(audio) {
      if (!audio) return;
      try {
        if ('preservesPitch' in audio) audio.preservesPitch = true;
        if ('mozPreservesPitch' in audio) audio.mozPreservesPitch = true;
        if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
      } catch (_err) {
        // 浏览器不支持时静默忽略
      }
    }

    /**
     * 在用户首次点击/交互时调用，遵循浏览器自动播放策略柔和唤醒循环 BGM。
     */
    unlockAndPlayBgm() {
      this.bgmUnlocked = true;
      const audio = this._ensureBgm();
      if (!audio || !this.enabled) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        audio.volume = this.bgmVolume;
        this._applyBgmRate();
        if (audio.paused) {
          const p = audio.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (_err) {
        // 忽略播放策略异常
      }
    }

    _applyBgmRate() {
      if (!this.bgm) return;
      try {
        this._applyPreservesPitch(this.bgm);
        this.bgm.playbackRate = this.isFever ? this.feverPlaybackRate : 1.0;
      } catch (_err) {
        // 忽略不支持变速的浏览器
      }
    }

    setFeverMode(active) {
      const next = Boolean(active);
      if (this.isFever === next) return;
      this.isFever = next;
      this._applyBgmRate();
    }

    handleVisibilityChange(isHidden) {
      const audio = this.bgm;
      if (!audio) return;
      if (isHidden) {
        if (!audio.paused) {
          this.bgmPausedByVisibility = true;
          try {
            audio.pause();
          } catch (_err) {
            // 忽略
          }
        }
      } else if (this.bgmPausedByVisibility || (this.bgmUnlocked && this.enabled)) {
        this.bgmPausedByVisibility = false;
        if (this.enabled && this.bgmUnlocked) {
          try {
            const p = audio.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (_err) {
            // 忽略
          }
        }
      }
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (typeof window === 'undefined') return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.28;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      if (!this.enabled) {
        if (this.bgm) {
          try {
            this.bgm.pause();
          } catch (_err) {
            // 忽略
          }
        }
      } else if (this.bgmUnlocked) {
        this.unlockAndPlayBgm();
      }
    }

    isEnabled() {
      return this.enabled;
    }

    /**
     * 播放单个音符包络。
     */
    playTone({
      freq = 440,
      endFreq = null,
      type = 'sine',
      startOffset = 0,
      duration = 0.12,
      gain = 0.45,
    }) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;

      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.25));
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      env.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playSelect() {
      this.playTone({ freq: 540, endFreq: 720, type: 'triangle', duration: 0.075, gain: 0.38 });
    }

    playDeselect() {
      this.playTone({ freq: 520, endFreq: 370, type: 'sine', duration: 0.065, gain: 0.28 });
    }

    playError() {
      this.playTone({ freq: 230, endFreq: 165, type: 'sawtooth', duration: 0.11, gain: 0.2 });
      this.playTone({ freq: 185, endFreq: 140, type: 'triangle', startOffset: 0.06, duration: 0.11, gain: 0.22 });
    }

    /**
     * 消除成功音效：随连击数沿五声音阶升高音调，模拟 QQ 连连看的爽快节奏。
     */
    playMatch(comboCount = 0) {
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
      const idx = Math.min(scale.length - 1, Math.max(0, comboCount));
      const rootFreq = scale[idx];

      this.playTone({ freq: rootFreq, type: 'triangle', duration: 0.13, gain: 0.42 });
      this.playTone({
        freq: rootFreq * 1.25,
        type: 'sine',
        startOffset: 0.055,
        duration: 0.17,
        gain: 0.42,
      });
      if (comboCount >= 2) {
        this.playTone({
          freq: rootFreq * 1.5,
          type: 'sine',
          startOffset: 0.11,
          duration: 0.2,
          gain: 0.34,
        });
      }
    }

    playHint() {
      const notes = [659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this.playTone({
          freq: f,
          type: 'sine',
          startOffset: i * 0.065,
          duration: 0.14,
          gain: 0.32,
        });
      });
    }

    playShuffle() {
      const notes = [330, 415, 523, 659, 523];
      notes.forEach((f, i) => {
        this.playTone({
          freq: f,
          type: 'triangle',
          startOffset: i * 0.045,
          duration: 0.09,
          gain: 0.26,
        });
      });
    }

    playBomb() {
      this.playTone({ freq: 240, endFreq: 65, type: 'sawtooth', duration: 0.22, gain: 0.38 });
      this.playTone({ freq: 880, endFreq: 1320, type: 'sine', startOffset: 0.06, duration: 0.18, gain: 0.3 });
    }

    playLevelClear() {
      const melody = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      melody.forEach((f, i) => {
        this.playTone({
          freq: f,
          type: 'triangle',
          startOffset: i * 0.09,
          duration: i === melody.length - 1 ? 0.38 : 0.16,
          gain: 0.42,
        });
      });
    }

    playGameOver() {
      const notes = [440, 392, 349.23, 293.66];
      notes.forEach((f, i) => {
        this.playTone({
          freq: f,
          type: 'sine',
          startOffset: i * 0.14,
          duration: 0.24,
          gain: 0.34,
        });
      });
    }

    playTimeTick() {
      this.playTone({ freq: 880, endFreq: 760, type: 'sine', duration: 0.05, gain: 0.18 });
    }
  }

  return { SoundEngine };
});
