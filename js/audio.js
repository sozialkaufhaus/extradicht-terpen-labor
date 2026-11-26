/**
 * 8-bit Web Audio API synthesizer for "ExtraDicht – Das Terpen-Labor".
 * Zero external audio assets; lazy AudioContext initialization on first gesture.
 */

export class SoundFX {
  constructor() {
    this._ctx = null;
    this._muted = false;
  }

  /**
   * Whether sound effects are currently muted.
   * @returns {boolean}
   */
  get isMuted() {
    return this._muted;
  }

  /**
   * Toggles mute state and returns the new muted boolean.
   * @returns {boolean}
   */
  toggleMute() {
    this._muted = !this._muted;
    return this._muted;
  }

  /**
   * Lazily initializes and resumes the AudioContext if supported and unmuted.
   * @returns {AudioContext|null}
   */
  _ensureContext() {
    if (this._muted || typeof window === 'undefined') {
      return null;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    try {
      if (!this._ctx) {
        this._ctx = new AudioCtx();
      }
      if (this._ctx.state === 'suspended') {
        this._ctx.resume().catch(() => {});
      }
      return this._ctx;
    } catch {
      return null;
    }
  }

  /**
   * Plays a single synthesized oscillator tone with an exponential gain envelope.
   */
  _tone(ctx, freq, duration, { type = 'square', offset = 0, gain = 0.08, endFreq = null } = {}) {
    const start = ctx.currentTime + offset;
    const stop = start + duration;

    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), stop);
    }

    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, stop);

    osc.connect(amp);
    amp.connect(ctx.destination);

    osc.start(start);
    osc.stop(stop + 0.01);
  }

  /**
   * Plays a short filtered noise burst for mechanical stamp / desk impact.
   */
  _noiseBurst(ctx, duration, { offset = 0, gain = 0.12, filterFreq = 600 } = {}) {
    const start = ctx.currentTime + offset;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, start);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);

    src.start(start);
  }

  /** Crisp retro UI button tick. */
  click() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    try {
      this._tone(ctx, 760, 0.035, { type: 'square', gain: 0.05, endFreq: 480 });
    } catch {
      // Safe no-op
    }
  }

  /** Tactile thud when placing a strain sample on the Prüftisch. */
  placeItem() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    try {
      this._tone(ctx, 150, 0.075, { type: 'triangle', gain: 0.12, endFreq: 62 });
      this._tone(ctx, 420, 0.03, { type: 'square', offset: 0.01, gain: 0.035, endFreq: 280 });
    } catch {
      // Safe no-op
    }
  }

  /** Heavy mechanical ink-stamp slam for FREIGEBEN. */
  stampApprove() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    try {
      this._noiseBurst(ctx, 0.09, { gain: 0.16, filterFreq: 750 });
      this._tone(ctx, 115, 0.09, { type: 'triangle', gain: 0.16, endFreq: 45 });
      this._tone(ctx, 523.25, 0.07, { type: 'square', offset: 0.06, gain: 0.06 });
      this._tone(ctx, 659.25, 0.11, { type: 'square', offset: 0.12, gain: 0.065 });
    } catch {
      // Safe no-op
    }
  }

  /** Heavy mechanical ink-stamp slam for ABLEHNEN. */
  stampReject() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    try {
      this._noiseBurst(ctx, 0.09, { gain: 0.16, filterFreq: 520 });
      this._tone(ctx, 98, 0.095, { type: 'triangle', gain: 0.16, endFreq: 38 });
      this._tone(ctx, 196, 0.12, { type: 'sawtooth', offset: 0.055, gain: 0.065, endFreq: 130 });
    } catch {
      // Safe no-op
    }
  }

  /** Cheerful 8-bit ascending arpeggio on verified match. */
  success() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        this._tone(ctx, freq, idx === notes.length - 1 ? 0.18 : 0.08, {
          type: 'square',
          offset: idx * 0.065,
          gain: 0.065,
        });
      });
    } catch {
      // Safe no-op
    }
  }

  /** Harsh 8-bit descending buzz on mismatch / penalty. */
  error() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    try {
      this._tone(ctx, 220, 0.11, { type: 'sawtooth', offset: 0, gain: 0.08, endFreq: 190 });
      this._tone(ctx, 165, 0.18, { type: 'sawtooth', offset: 0.1, gain: 0.085, endFreq: 110 });
    } catch {
      // Safe no-op
    }
  }

  /** Retro counter bell chime when calling the next visitor. */
  nextVisitor() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    try {
      this._tone(ctx, 880, 0.07, { type: 'triangle', offset: 0, gain: 0.08 });
      this._tone(ctx, 1174.66, 0.16, { type: 'triangle', offset: 0.065, gain: 0.085 });
    } catch {
      // Safe no-op
    }
  }
}

export const soundFX = new SoundFX();
