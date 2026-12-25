// 音：Web Audio API ですべて合成する（音のファイルは使わない）
const OUT = 0.25; // 全体の大きさ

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
        this.master = ctx.createGain(); this.master.gain.value = 0.75;
        // さいごの出口：大きすぎない音にそろえ、消音もここ1か所で
        this.out = ctx.createGain(); this.out.gain.value = this.enabled ? OUT : 0;
        this.master.connect(comp); comp.connect(this.out); this.out.connect(ctx.destination);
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
      if (this.ctx.state !== 'running' && !document.hidden) { const r = this.ctx.resume(); if (r && r.catch) r.catch(() => {}); }
    } catch (e) { this.ctx = null; }
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.out) this.out.gain.value = on ? OUT : 0;
  }
  // 画面がかくれたら止める・もどったら続ける
  setHidden(hidden) {
    if (!this.ctx) return;
    try { const r = hidden ? this.ctx.suspend() : this.ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* 無視 */ }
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
  shotgun() {
    if (!this.ok) return;
    const t = this.ctx.currentTime, v = 0.92 + Math.random() * 0.16;
    this.burst(t, 'lowpass', 1500 * v, 0.6, 0.3, 1.1); this.burst(t, 'bandpass', 2600 * v, 0.5, 0.09, 0.9);
    this.tone(t, 'sine', 120 * v, 34, 0.26, 1.1);
    this.burst(t + 0.34, 'bandpass', 1500, 4, 0.05, 0.45); this.burst(t + 0.5, 'bandpass', 2300, 4, 0.05, 0.5); // ガシャッ
  }
  beam() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'sawtooth', 1900, 220, 0.24, 0.34); this.tone(t, 'square', 950, 110, 0.2, 0.16); this.tone(t, 'sine', 240, 60, 0.2, 0.7);
    this.burst(t, 'highpass', 3800, 0.6, 0.14, 0.3);
  }
  // ---- ミッションのロボット ----
  ping() { if (!this.ok || this.ctx.currentTime - (this._ping || 0) < 0.07) return; const t = this._ping = this.ctx.currentTime; this.tone(t, 'triangle', 2500, 2300, 0.12, 0.3); this.tone(t, 'sine', 3700, 3600, 0.09, 0.14); }
  shatter() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'highpass', 4200, 0.8, 0.3, 0.6); [3100, 2600, 2100, 1700].forEach((f, i) => this.tone(t + i * 0.05, 'triangle', f, f * 0.9, 0.14, 0.22)); }
  rev() { if (!this.ok) return; const t = this.ctx.currentTime; this.tone(t, 'sawtooth', 90, 420, 0.8, 0.22); }
  dash() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'bandpass', 900, 0.8, 0.5, 0.5, 0.05); }
  clang() { if (!this.ok) return; const t = this.ctx.currentTime; this.tone(t, 'square', 320, 180, 0.2, 0.2); this.tone(t, 'triangle', 860, 640, 0.35, 0.3); }
  power() { if (!this.ok) return; const t = this.ctx.currentTime; this.tone(t, 'triangle', 300, 900, 0.8, 0.22); }
  pop() { if (!this.ok) return; const t = this.ctx.currentTime; this.tone(t, 'triangle', 700, 1500, 0.09, 0.3); this.burst(t, 'bandpass', 2400, 1, 0.08, 0.3); }
  warn() { if (!this.ok) return; const t = this.ctx.currentTime; [0, 0.28, 0.56].forEach((d) => this.tone(t + d, 'square', 520, 500, 0.14, 0.14)); }
  stomp() { if (!this.ok) return; const t = this.ctx.currentTime; this.tone(t, 'sine', 90, 26, 0.5, 1.2); this.burst(t, 'lowpass', 420, 0.8, 0.45, 1); }
  bigBreak() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'lowpass', 1600, 0.6, 0.7, 1.1); this.tone(t, 'sine', 160, 30, 0.6, 1); [784, 1047, 1319, 1568].forEach((f, i) => this.tone(t + 0.15 + i * 0.07, 'triangle', f, f, 0.3, 0.26)); }
  crackle() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'lowpass', 900 + Math.random() * 900, 0.8, 0.2, 0.55); }
  gate() { if (!this.ok || this.ctx.currentTime - (this._gate || 0) < 0.25) return; const t = this._gate = this.ctx.currentTime; this.tone(t, 'sine', 380, 1100, 0.3, 0.16); }
  swap() { if (!this.ok) return; const t = this.ctx.currentTime; this.burst(t, 'bandpass', 1800, 4, 0.05, 0.4); this.tone(t + 0.07, 'triangle', 660, 990, 0.09, 0.2); }
  wave(boss) { if (!this.ok) return; const t = this.ctx.currentTime; (boss ? [196, 185, 196, 131] : [392, 392, 587]).forEach((f, i) => { this.tone(t + i * 0.17, 'sawtooth', f, f, boss ? 0.32 : 0.2, 0.17); this.tone(t + i * 0.17, 'triangle', f, f, 0.25, 0.35); }); }
  waveClear() { if (!this.ok) return; const t = this.ctx.currentTime; [659, 784, 1047].forEach((f, i) => this.tone(t + i * 0.1, 'triangle', f, f, 0.3, 0.4)); }
  star(i) { if (!this.ok) return; const t = this.ctx.currentTime; const f = [784, 988, 1319][i] || 784; this.tone(t, 'triangle', f, f, 0.45, 0.5); this.tone(t, 'sine', f * 2, f * 2, 0.35, 0.2); }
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
    // 上がっていくファンファーレ → 和音 → キラキラ
    [523, 659, 784, 1046].forEach((f, i) => { this.tone(t + i * 0.12, 'triangle', f, f, 0.35, 0.5); this.tone(t + i * 0.12, 'square', f / 2, f / 2, 0.2, 0.12); });
    [523, 659, 784, 1046].forEach((f) => this.tone(t + 0.55, 'triangle', f, f, 1.3, 0.3));
    this.tone(t + 0.55, 'sine', 130, 128, 1.0, 0.5);
    [1568, 2093, 2637, 3136].forEach((f, i) => this.tone(t + 0.75 + i * 0.09, 'sine', f, f, 0.4, 0.18));
  }
  // たいりょくが なくなった：こわくない、やさしく下がる音
  lose() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    [659, 587, 523].forEach((f, i) => this.tone(t + i * 0.18, 'triangle', f, f, 0.35, 0.35));
  }
  start() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'sawtooth', 160, 640, 0.35, 0.12);
    [784, 1175].forEach((f, i) => this.tone(t + 0.14 + i * 0.11, 'triangle', f, f, 0.3, 0.4));
  }
  tick() { if (!this.ok) return; const t = this.ctx.currentTime; this.tone(t, 'triangle', 1320, 1400, 0.05, 0.2); }

  // ドローンのうなり：近いほど大きく
  setHum(dist, count) {
    if (!this.ctx || !this.hum) return;
    const k = count > 0 ? Math.max(0, 1 - dist / 28) : 0;
    const target = this.enabled ? k * k * 0.09 : 0;
    this.hum.gain.setTargetAtTime(target, this.ctx.currentTime, 0.1);
  }
}
