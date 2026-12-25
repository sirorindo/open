import { Music } from './music.js';
// 効果音。音のファイルは使わず、その場で合成する（オリジナル）
export class Sound {
  constructor() { this.on = true; this.bgm = true; this.want = null; }
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => { }); return; } try {
      const a = this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.out = a.createGain(); this.out.gain.value = this.on ? .5 : 0; const c = a.createDynamicsCompressor(); this.out.connect(c).connect(a.destination);
      const f = this.ef = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; this.eg = a.createGain(); this.eg.gain.value = 0; f.connect(this.eg).connect(this.out); this.eo = ['sawtooth', 'triangle'].map((t, i) => { const o = a.createOscillator(); o.type = t; o.connect(f); o.start(); return o; });
      const b = this.nb = a.createBuffer(1, a.sampleRate, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const w = a.createBufferSource(); w.buffer = b; w.loop = true; const wf = this.wf = a.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 900; this.wg = a.createGain(); this.wg.gain.value = 0; w.connect(wf).connect(this.wg).connect(this.out); w.start();
      this.co = a.createOscillator(); this.co.type = 'triangle'; this.cg = a.createGain(); this.cg.gain.value = 0; this.co.connect(this.cg).connect(this.out); this.co.start();
      this.mu = new Music(a, this.out, b); setInterval(() => this.mu.tick(), 100); this.song(...(this.want || []));
    } catch { this.ac = null; }
  }
  set(on) { this.on = on; if (this.ac) this.out.gain.setTargetAtTime(on ? .5 : 0, this.ac.currentTime, .05); }
  tone(f, t = 0, d = .12, type = 'square', v = .12, to) { const a = this.ac; if (!a || (a.currentTime > 0 && a.state !== 'running')) return; const s = a.currentTime + t, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + d); o.connect(g).connect(this.out); o.start(s); o.stop(s + d); }
  noise(d, f, v, to) { const a = this.ac; if (!a || (a.currentTime > 0 && a.state !== 'running')) return; const s = a.currentTime, n = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain(); n.buffer = this.nb; q.type = 'bandpass'; q.frequency.setValueAtTime(f, s); if (to) q.frequency.exponentialRampToValueAtTime(to, s + d); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + d); n.connect(q).connect(g).connect(this.out); n.start(s, Math.random() * .5); n.stop(s + d); }
  drive(k, active) { const a = this.ac; if (!a) return; const t = a.currentTime, v = Math.abs(k.v), S = (p, x) => p.setTargetAtTime(x, t, .06); S(this.eg.gain, active ? .05 + v * .0009 : 0); S(this.eo[0].frequency, 55 + v * 2.4 + (k.boost > 0 ? 30 : 0)); S(this.eo[1].frequency, 111 + v * 4.8); S(this.ef.frequency, 300 + v * 16); S(this.wg.gain, active ? (k.glide ? .16 : v * .0012) : 0); S(this.wf.frequency, k.glide ? 1500 : 700 + v * 12); S(this.cg.gain, active && k.held && k.charge > .05 ? .045 : 0); S(this.co.frequency, 220 + k.charge * 190); }
  // 曲を選ぶ。まだ音が出せないときは覚えておき、出せるようになったら鳴らす
  song(id, soft) { this.want = id ? [id, soft] : null; if (!this.mu) return; if (id && this.bgm) this.mu.play(id, soft); else this.mu.stop(); }
  setBgm(on) { this.bgm = on; this.song(...(this.want || [])); }
  hush() { if (this.ac) for (const g of [this.eg, this.wg, this.cg]) g.gain.setTargetAtTime(0, this.ac.currentTime, .05); }
}
