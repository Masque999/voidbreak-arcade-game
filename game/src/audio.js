// audio.js — all sound is synthesised with WebAudio. No audio files, no network.
// One job: tiny bleeps and booms for every game event, created on first gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  // Call from any user gesture; browsers only allow audio after one.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch (_e) {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (_e) { /* audio is best-effort */ }
  }

  _noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = lowpass;
      src.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      src.start(t);
    } catch (_e) { /* audio is best-effort */ }
  }

  shoot() { this._tone(720, 0.07, 'square', 0.10, 240); }
  boom(big) {
    this._noise(big ? 0.5 : 0.28, big ? 0.5 : 0.32, big ? 900 : 1400);
    this._tone(big ? 120 : 170, big ? 0.4 : 0.22, 'sine', 0.35, 40);
  }
  pickup(combo) {
    const base = 520 + Math.min(combo, 12) * 40;
    this._tone(base, 0.09, 'sine', 0.16, base * 1.6);
  }
  graze() { this._tone(1180, 0.05, 'triangle', 0.10, 1560); }
  dash() { this._noise(0.14, 0.16, 2600); }
  hurt() {
    this._noise(0.35, 0.4, 700);
    this._tone(220, 0.35, 'sawtooth', 0.22, 55);
  }
  waveClear() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.16, 'triangle', 0.16), i * 70);
    });
  }
  gameOver() {
    [392, 311, 233, 175].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.3, 'triangle', 0.18), i * 160);
    });
  }
  start() {
    [262, 392, 523].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.12, 'triangle', 0.15), i * 60);
    });
  }
}
