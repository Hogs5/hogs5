// Synthesized Web Audio SFX only — NO music.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdRunning = false;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(this.muted ? 0 : 0.022, this.ctx.currentTime, 0.08);
    }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.ensureQuietCrowd();
  }

  ensureQuietCrowd() {
    if (!this.ctx || this.crowdRunning) return;
    try {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2) * 0.5;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 520;
      filter.Q.value = 0.9;

      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.022;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      this.crowdGain = gain;
      this.crowdRunning = true;
    } catch {
      // ignore audio init failures in headless browsers
    }
  }

  tone(freq, dur, type = "triangle", vol = 0.14, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur, freq = 900, vol = 0.10, q = 1.2) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  skate() { this.noise(0.07, 2400, 0.03, 2.2); }
  deke() {
    this.noise(0.08, 2800, 0.08, 2.0);
    this.tone(380, 0.07, "triangle", 0.08, 560);
  }
  poke(hit = false) {
    this.tone(hit ? 520 : 320, 0.06, "square", hit ? 0.11 : 0.06, hit ? 240 : 180);
    this.noise(0.05, hit ? 2200 : 1500, hit ? 0.09 : 0.04, 1.8);
  }
  uiClick(snap = false) {
    this.tone(snap ? 620 : 440, snap ? 0.055 : 0.035, "triangle", snap ? 0.09 : 0.06, snap ? 840 : 520);
  }
  pass() { this.tone(240, 0.08, "triangle", 0.11, 130); this.noise(0.05, 1600, 0.05, 1.5); }
  shot(power = 0.6) {
    this.tone(190 + power * 110, 0.12, "sawtooth", 0.12 + power * 0.07, 75);
    this.noise(0.09, 1400, 0.09 + power * 0.05, 1.2);
  }
  hadouken() {
    this.tone(280, 0.32, "sawtooth", 0.18, 760);
    this.tone(140, 0.36, "triangle", 0.16, 420);
    this.noise(0.26, 1900, 0.12, 1.8);
  }
  // HD-38: #47 blue-line wind-up — rising electric charge shimmer (SFX only)
  blueCharge() {
    this.tone(180, 0.34, "sawtooth", 0.07, 720);
    this.tone(540, 0.3, "triangle", 0.05, 1320);
    this.noise(0.3, 3200, 0.035, 2.2);
  }
  hit(big = false) {
    this.tone(big ? 115 : 150, big ? 0.19 : 0.11, "square", big ? 0.18 : 0.11, 45);
    this.noise(big ? 0.16 : 0.09, big ? 520 : 880, big ? 0.16 : 0.09, 1.0);
  }
  save() { this.tone(180, 0.11, "sine", 0.12, 95); this.noise(0.07, 700, 0.07, 1.0); }
  post() { this.tone(860, 0.24, "triangle", 0.17, 640); }
  // Lane Arena heater button: warm relay click + tiny happy chirp (SFX only, respects mute)
  heaterClick() {
    if (this.muted || !this.ctx) return;
    this.noise(0.05, 520, 0.09, 1.4);
    this.tone(660, 0.09, "square", 0.05, 990);
    setTimeout(() => this.tone(880, 0.12, "triangle", 0.05, 1180), 90);
  }
  board() { this.tone(110, 0.08, "sine", 0.09, 60); }
  cone() { this.tone(540, 0.11, "triangle", 0.12, 820); }
  goal() {
    if (this.muted || !this.ctx) return;
    // Arena goal horn (two detuned low sawtooths) + crowd pop
    this.tone(132, 0.85, "sawtooth", 0.15, 128);
    this.tone(166, 0.85, "sawtooth", 0.12, 162);
    this.noise(0.65, 950, 0.11, 0.7);
  }
  // HD-40: hat trick — celebratory second horn blast (~0.35 s after the goal horn)
  hatTrickHorn() {
    if (this.muted || !this.ctx) return;
    this.tone(146, 0.7, "sawtooth", 0.14, 142);
    this.tone(184, 0.7, "sawtooth", 0.11, 180);
    this.noise(0.5, 1100, 0.08, 0.8);
  }
  // HD-40: hat plops into a crew bucket / shovel
  hatPlop() {
    if (this.muted || !this.ctx) return;
    this.tone(320, 0.05, "triangle", 0.05, 180);
  }
  buzzer() {
    this.tone(112, 0.65, "sawtooth", 0.15, 108);
    this.tone(149, 0.65, "square", 0.09, 145);
  }
  whistle() {
    this.tone(2400, 0.22, "sine", 0.09, 2250);
  }
}

export const sound = new SoundEngine();
