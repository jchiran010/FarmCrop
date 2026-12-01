/**
 * audio.js — Procedural Web Audio API sound effects (zero external audio files).
 */
(function (FT) {
  'use strict';

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastWaterPlay = 0;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
    }

    isMuted() {
      return this.muted;
    }

    _playTone({ freq = 440, endFreq = null, duration = 0.1, type = 'sine', gain = 0.12, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.exponentialRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.25));
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(amp);
      amp.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    playClick() {
      this._playTone({ freq: 560, endFreq: 740, duration: 0.06, type: 'triangle', gain: 0.08 });
    }

    playPlant() {
      this._playTone({ freq: 210, endFreq: 130, duration: 0.09, type: 'triangle', gain: 0.12 });
      this._playTone({ freq: 380, endFreq: 520, duration: 0.08, type: 'sine', gain: 0.07, delay: 0.03 });
    }

    playWater() {
      const nowMs = performance.now();
      if (nowMs - this.lastWaterPlay < 120) return;
      this.lastWaterPlay = nowMs;
      this._playTone({ freq: 420, endFreq: 690, duration: 0.12, type: 'sine', gain: 0.09 });
      this._playTone({ freq: 620, endFreq: 880, duration: 0.1, type: 'sine', gain: 0.05, delay: 0.04 });
    }

    playHarvest() {
      this._playTone({ freq: 523.25, duration: 0.09, type: 'triangle', gain: 0.12, delay: 0 });
      this._playTone({ freq: 659.25, duration: 0.1, type: 'triangle', gain: 0.12, delay: 0.055 });
      this._playTone({ freq: 783.99, duration: 0.14, type: 'sine', gain: 0.13, delay: 0.11 });
    }

    playRepair() {
      this._playTone({ freq: 330, endFreq: 660, duration: 0.1, type: 'square', gain: 0.06 });
      this._playTone({ freq: 660, endFreq: 880, duration: 0.09, type: 'triangle', gain: 0.08, delay: 0.07 });
    }

    playUpgrade() {
      this._playTone({ freq: 440, duration: 0.08, type: 'triangle', gain: 0.1, delay: 0 });
      this._playTone({ freq: 554.37, duration: 0.08, type: 'triangle', gain: 0.1, delay: 0.06 });
      this._playTone({ freq: 880, duration: 0.16, type: 'sine', gain: 0.11, delay: 0.12 });
    }

    playWarning() {
      this._playTone({ freq: 310, endFreq: 250, duration: 0.16, type: 'sawtooth', gain: 0.06, delay: 0 });
      this._playTone({ freq: 310, endFreq: 250, duration: 0.16, type: 'sawtooth', gain: 0.06, delay: 0.2 });
    }

    playCountdown(isGo) {
      if (isGo) {
        this._playTone({ freq: 784, endFreq: 1046, duration: 0.2, type: 'triangle', gain: 0.13 });
      } else {
        this._playTone({ freq: 440, duration: 0.1, type: 'triangle', gain: 0.09 });
      }
    }

    playLevelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this._playTone({ freq: n, duration: 0.18, type: 'triangle', gain: 0.12, delay: i * 0.09 });
      });
    }

    playFail() {
      const notes = [392, 349.23, 311.13, 261.63];
      notes.forEach((n, i) => {
        this._playTone({ freq: n, duration: 0.2, type: 'sawtooth', gain: 0.07, delay: i * 0.12 });
      });
    }
  }

  FT.SoundManager = SoundManager;
})(window.FT = window.FT || {});
