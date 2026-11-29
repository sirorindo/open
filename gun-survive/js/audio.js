// 音：Web Audio API ですべて合成する（音のファイルは使わない）
export class Sfx {
  constructor() {
    this.ctx = null; this.enabled = true; this.voices = 0;
  }

  // 画面をさわったときに呼ぶ（Safari は ユーザーの操作のあとでないと音が出ない）
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        this.ctx = ctx;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.12;
        this.master = ctx.createGain(); this.master.gain.value = this.enabled ? 0.75 : 0;
        this.master.connect(comp); comp.connect(ctx.destination);
        // 白いノイズ（1秒）
        const len = ctx.sampleRate;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noise = buf;
        // ドローンのうなり（ずっと鳴らして大きさだけ変える）
        this.hum = ctx.createGain(); this.hum.gain.value = 0;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 2;
        this.humOsc = [];
        for (const f of [146, 149.5, 292]) {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
          const g = ctx.createGain(); g.gain.value = f > 200 ? 0.25 : 0.5;
          o.connect(g); g.connect(lp); o.start();
          this.humOsc.push(o);
        }
        lp.connect(this.hum); this.hum.connect(this.master);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { this.ctx = null; }
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.75 : 0;
  }

  get ok() { return this.ctx && this.ctx.state === 'running' && this.enabled; }

  // ---- 部品 ----
  noiseSrc(t, dur) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.start(t, Math.random() * 0.5, dur + 0.05);
    return s;
  }
  env(t, peak, attack, decay) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  }
  filt(type, f, q = 0.8) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  tone(t, type, f0, f1, dur, peak, dest = this.master) {
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.env(t, peak, 0.002, dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  burst(t, type, f, q, dur, peak, attack = 0.001) {
    const s = this.noiseSrc(t, dur + attack);
    const b = this.filt(type, f, q);
    const g = this.env(t, peak, attack, dur);
    s.connect(b); b.connect(g); g.connect(this.master);
  }

  // ---- 効果音 ----
  shot() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const v = 0.9 + Math.random() * 0.2;
    this.burst(t, 'bandpass', 2400 * v, 0.6, 0.06, 0.9);   // パン（はじける音）
    this.burst(t, 'lowpass', 900 * v, 0.7, 0.16, 0.75);    // からだ
    this.tone(t, 'sine', 150 * v, 42, 0.12, 0.9);          // ドン（低い音）
    this.burst(t + 0.02, 'highpass', 5000, 0.5, 0.08, 0.12); // しっぽ
  }
  empty() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'highpass', 3000, 2, 0.03, 0.5); }
  magOut() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'bandpass', 1600, 4, 0.05, 0.5); this.tone(t, 'square', 420, 300, 0.04, 0.08); }
  magIn() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'bandpass', 1200, 5, 0.06, 0.7); this.burst(t + 0.05, 'bandpass', 2600, 6, 0.03, 0.5); }
  bolt() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'bandpass', 2000, 3, 0.04, 0.6); this.burst(t + 0.09, 'bandpass', 3200, 4, 0.04, 0.7); }
  hit(killed) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'square', killed ? 1500 : 1900, killed ? 1100 : 1700, 0.035, 0.12);
    this.burst(t, 'bandpass', 4200, 3, 0.03, 0.25);
  }
  kill(drone) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    // ボン → キラキラ（光になって消える）
    const s = this.noiseSrc(t, 0.6);
    const b = this.filt('lowpass', 3200, 0.8);
    b.frequency.setValueAtTime(3200, t); b.frequency.exponentialRampToValueAtTime(220, t + 0.5);
    const g = this.env(t, 0.9, 0.003, 0.5);
    s.connect(b); b.connect(g); g.connect(this.master);
    this.tone(t, 'sine', 220, 45, 0.3, 0.8);
    const base = drone ? 1320 : 990;
    [0, 0.06, 0.12, 0.18].forEach((dt, i) => this.tone(t + 0.12 + dt, 'triangle', base * (1 + i * 0.25), base * (1 + i * 0.25) * 1.02, 0.18, 0.12));
  }
  charge() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'square', 600, 1500, 0.45, 0.06);
  }
  hurt() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'sawtooth', 200, 80, 0.22, 0.3);
    this.burst(t, 'lowpass', 600, 1, 0.2, 0.6);
  }
  step(sprint) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.burst(t, 'lowpass', sprint ? 520 : 420, 1.2, 0.07, sprint ? 0.22 : 0.15, 0.004);
  }
  jump() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'lowpass', 700, 1, 0.08, 0.18, 0.004); }
  land() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'lowpass', 380, 1, 0.14, 0.45, 0.003); this.tone(t, 'sine', 90, 50, 0.1, 0.25); }
  ui() { if (!this.ok) return; const t = this.ctx.currentTime; this.tone(t, 'triangle', 880, 990, 0.06, 0.12); }
  clear() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => this.tone(t + i * 0.12, 'triangle', f, f, 0.35, 0.2));
  }

  // ドローンのうなり：近いほど大きく
  setHum(dist, count) {
    if (!this.ctx || !this.hum) return;
    const k = count > 0 ? Math.max(0, 1 - dist / 28) : 0;
    const target = this.enabled ? k * k * 0.09 : 0;
    this.hum.gain.setTargetAtTime(target, this.ctx.currentTime, 0.1);
  }
}
