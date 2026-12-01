// WebAudio sound: every effect and the music loop are synthesized with
// oscillators and filtered noise — no audio files, no network, nothing to load.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.enabled = true; // shot staging turns this off
  }

  // Create the context on the first real player gesture (browsers require it).
  ensure() {
    if (!this.enabled || this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  // One short oscillator blip: frequency slides from `from` to `to`.
  blip({ from = 440, to = 220, dur = 0.12, type = 'square', vol = 0.2, when = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // A burst of filtered noise (explosions, hits).
  noise({ dur = 0.25, vol = 0.3, freq = 1200, when = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() {
    this.blip({ from: 880, to: 320, dur: 0.07, type: 'square', vol: 0.08 });
  }
  enemyHit() {
    this.blip({ from: 300, to: 140, dur: 0.08, type: 'triangle', vol: 0.16 });
  }
  explode() {
    this.noise({ dur: 0.3, vol: 0.32, freq: 900 });
    this.blip({ from: 220, to: 40, dur: 0.3, type: 'sawtooth', vol: 0.2 });
  }
  powerUp() {
    this.blip({ from: 520, to: 520, dur: 0.09, type: 'sine', vol: 0.2 });
    this.blip({ from: 660, to: 660, dur: 0.09, type: 'sine', vol: 0.2, when: 0.08 });
    this.blip({ from: 880, to: 880, dur: 0.14, type: 'sine', vol: 0.2, when: 0.16 });
  }
  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) =>
      this.blip({ from: f, to: f, dur: 0.14, type: 'triangle', vol: 0.18, when: i * 0.09 }),
    );
  }
  playerDown() {
    this.noise({ dur: 0.6, vol: 0.4, freq: 500 });
    this.blip({ from: 320, to: 30, dur: 0.6, type: 'sawtooth', vol: 0.25 });
  }
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) =>
      this.blip({ from: f, to: f, dur: 0.28, type: 'triangle', vol: 0.2, when: i * 0.22 }),
    );
  }
  click() {
    this.blip({ from: 1200, to: 900, dur: 0.05, type: 'sine', vol: 0.12 });
  }

  // Music: a 16-step neon bassline with a sparse lead, scheduled in 100 ms ticks.
  startMusic() {
    this.ensure();
    if (!this.ctx || this.musicTimer) return;
    const bass = [55, 0, 55, 0, 65.41, 0, 55, 0, 49, 0, 49, 0, 58.27, 0, 73.42, 0];
    const lead = [0, 0, 440, 0, 0, 523.25, 0, 0, 0, 0, 659.25, 0, 587.33, 0, 0, 0];
    this.musicStep = 0;
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.muted) return;
      const step = this.musicStep % 16;
      const b = bass[step];
      if (b) this.blip({ from: b, to: b, dur: 0.22, type: 'triangle', vol: 0.1 });
      const l = lead[step];
      if (l) this.blip({ from: l, to: l, dur: 0.18, type: 'sine', vol: 0.05 });
      this.musicStep++;
    }, 150);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
