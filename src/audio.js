// Procedural Web Audio sound effects (zero external assets required)
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.unlocked = true;

    // Continuous scooter engine purr
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 62;
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    gain.gain.value = 0.0;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();

    this.engineOsc = osc;
    this.engineFilter = filter;
    this.engineGain = gain;
  }

  setMuted(m) {
    this.muted = m;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(m ? 0 : 0.03, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  updateEngine(speedRatio, active) {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    const clamped = Math.max(0, Math.min(1.5, speedRatio));
    this.engineOsc.frequency.setTargetAtTime(55 + clamped * 115, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(190 + clamped * 420, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.022 + Math.min(clamped, 1) * 0.038, now, 0.06);
  }

  _beep(freq, endFreq, duration, type = 'triangle', volume = 0.14, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  _noise(duration, volume = 0.18, filterFreq = 800, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
  }

  horn() {
    // Classic Indian scooter double "peep-peep"
    this._beep(520, 510, 0.09, 'sawtooth', 0.09, 0);
    this._beep(655, 645, 0.09, 'sawtooth', 0.07, 0);
    this._beep(520, 510, 0.12, 'sawtooth', 0.09, 0.13);
    this._beep(655, 645, 0.12, 'sawtooth', 0.07, 0.13);
  }

  punch() {
    this._beep(190, 58, 0.14, 'sine', 0.22);
    this._noise(0.09, 0.18, 900);
  }

  bonk() {
    this._beep(360, 120, 0.16, 'square', 0.12);
    this._beep(150, 52, 0.22, 'sine', 0.2);
    this._noise(0.14, 0.18, 650);
  }

  throwSwoosh() {
    this._beep(320, 740, 0.14, 'triangle', 0.1);
    this._noise(0.12, 0.09, 1800);
  }

  explosion() {
    this._noise(0.55, 0.34, 480);
    this._beep(130, 32, 0.45, 'sawtooth', 0.22);
  }

  chaiBoost() {
    this._beep(420, 640, 0.12, 'triangle', 0.12, 0);
    this._beep(640, 880, 0.14, 'triangle', 0.12, 0.08);
    this._beep(880, 1180, 0.2, 'sine', 0.11, 0.16);
  }

  pickup() {
    this._beep(520, 780, 0.08, 'triangle', 0.12, 0);
    this._beep(780, 1040, 0.12, 'triangle', 0.12, 0.06);
  }

  parcelGrab() {
    this._beep(440, 440, 0.08, 'triangle', 0.13, 0);
    this._beep(554, 554, 0.08, 'triangle', 0.13, 0.07);
    this._beep(659, 659, 0.14, 'triangle', 0.14, 0.14);
  }

  deliveryScore() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => this._beep(n, n, i === 3 ? 0.28 : 0.1, 'triangle', 0.15, i * 0.085));
  }

  challan() {
    this._beep(820, 640, 0.18, 'square', 0.09, 0);
    this._beep(640, 820, 0.18, 'square', 0.09, 0.18);
  }

  crash() {
    this._noise(0.18, 0.22, 500);
    this._beep(120, 45, 0.18, 'sawtooth', 0.12);
  }

  win() {
    const seq = [523, 659, 784, 659, 1046, 1318];
    seq.forEach((n, i) => this._beep(n, n, i >= 4 ? 0.3 : 0.11, 'triangle', 0.16, i * 0.11));
  }
}
