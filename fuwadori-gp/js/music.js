// BGM。曲はオリジナルで、音のファイルは使わずその場で鳴らす。
// 1小節＝8つ。「-」は伸ばす、「.」は休み。A を2回 → B の順にくり返す
const SONGS = {
  'sky-harbor': { bpm: 136, lead: 'square', a: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'], b: ['Am', 'Em', 'F', 'C', 'Am', 'Em', 'F', 'G'],
    A: 'E5 - G5 - C6 - B5 A5|G5 - D5 - G5 - - .|A5 - C6 - E6 - D6 C6|A5 - - G5 F5 - - .|E5 - G5 - C6 - D6 E6|D6 - B5 - G5 - - .|F5 G5 A5 C6 A5 - F5 -|E5 - - - . . G5 -', B: 'A5 - E5 - A5 B5 C6 -|B5 - G5 - E5 - - .|F5 - A5 - C6 - A5 -|G5 - - - E5 - - .|A5 - E5 - A5 B5 C6 -|E6 - D6 - B5 - - .|C6 - A5 - F5 - A5 C6|D6 - - - B5 - G5 -' },
  'neon-factory': { bpm: 128, lead: 'sawtooth', a: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'Am'], b: ['F', 'G', 'Em', 'Am', 'F', 'G', 'Am', 'Am'],
    A: 'A5 . E5 A5 . C6 B5 A5|A5 . F5 A5 . C6 - .|G5 . E5 G5 . C6 D6 C6|B5 . G5 D5 - - . .|A5 . E5 A5 . C6 D6 E6|F6 . E6 C6 . A5 - .|G5 . B5 D6 . D6 C6 B5|A5 - - - . . . .', B: 'C6 - - A5 - - F5 -|D6 - - B5 - - G5 -|B5 - - G5 - - E5 -|C6 - B5 - A5 - - .|C6 - - A5 - - C6 -|D6 - - B5 - - D6 -|E6 - - - D6 - C6 -|A5 - - - . . E5 G5' },
  'starlight-castle': { bpm: 124, lead: 'triangle', a: ['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Bb', 'F'], b: ['Bb', 'C', 'Am', 'Dm', 'Bb', 'C', 'F', 'F'],
    A: 'C6 - A5 - F5 - A5 C6|D6 - A5 - F5 - - .|Bb5 - D6 - F6 - D6 -|E6 - C6 - G5 - - .|C6 - A5 - F5 - A5 C6|D6 - F6 - E6 - D6 -|Bb5 - D6 - F6 - D6 -|C6 - - - . . . .', B: 'D6 - - F6 - - D6 -|C6 - - E6 - - C6 -|C6 - - A5 - - E5 -|F5 - A5 - D6 - - .|D6 - - F6 - - Bb5 -|G5 - C6 - E6 - G6 -|F6 - - - C6 - A5 -|F5 - - - . . . .' },
};
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = n => 12 * (+n.at(-1) + 1) + PC[n[0]] + (n[1] === 'b' ? -1 : 0), hz = m => 440 * 2 ** ((m - 69) / 12);
const chord = c => { const r = PC[c[0]] + (c[1] === 'b' ? -1 : 0); return [r, r + (c.endsWith('m') ? 3 : 4), r + 7]; };
export const parse = s => s.split('|').map(b => b.split(' '));
for (const k in SONGS) { const s = SONGS[k]; s.bars = [...parse(s.A), ...parse(s.A), ...parse(s.B)]; s.ch = [...s.a, ...s.a, ...s.b].map(chord); }
export { SONGS };

export class Music {
  constructor(ac, dest, noise) { this.ac = ac; this.noise = noise; this.g = ac.createGain(); this.g.gain.value = 0; this.g.connect(dest); this.f = ac.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 2600; this.f.connect(this.g); this.song = null; this.step = 0; this.next = 0; this.up = 0; this.rate = 1; this.soft = false; this.held = false; this.vol = 0; }
  // soft＝タイトルや結果のとき。太鼓なしで小さく
  play(id, soft = false) { const s = SONGS[id] || SONGS['sky-harbor']; if (this.song !== s || this.soft !== soft) { this.song = s; this.step = 0; this.next = this.ac.currentTime + .08; } this.soft = soft; this.up = 0; this.rate = 1; this.held = false; this.level(this.vol = soft ? .75 : 1.25); }
  hold(on) { this.held = on; this.level(on ? 0 : this.song ? this.vol : 0); } // 一時停止。続きから鳴る
  level(v) { this.g.gain.setTargetAtTime(v, this.ac.currentTime, .12); }
  stop() { this.level(0); this.song = null; this.held = false; }
  hurry() { this.up = 2; this.rate = 1.1; } // さいごの1周：少し速く、少し高く
  note(type, f, t, d, v, out = this.f) { const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.value = f; g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.setTargetAtTime(v * .55, t + .03, .08); g.gain.setTargetAtTime(0, t + d * .85, .03); o.connect(g).connect(out); o.start(t); o.stop(t + d + .15); }
  hit(t, d, f, v) { const n = this.ac.createBufferSource(), q = this.ac.createBiquadFilter(), g = this.ac.createGain(); n.buffer = this.noise; q.type = 'highpass'; q.frequency.value = f; g.gain.value = 0; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); n.connect(q).connect(g).connect(this.g); n.start(t, (this.step * .037) % .6); n.stop(t + d); }
  kick(t) { const o = this.ac.createOscillator(), g = this.ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + .12); g.gain.value = 0; g.gain.setValueAtTime(.34, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g).connect(this.g); o.start(t); o.stop(t + .17); }
  // いまから少し先までの音を予約する。0.1秒ごとに呼ぶ
  tick(ahead = .3) {
    const s = this.song; if (!s || this.held || this.ac.state === 'suspended') return; const now = this.ac.currentTime; if (this.next < now - .3) this.next = now + .05; // 止まっていた分は飛ばす
    while (this.next < now + ahead) {
      const e = 30 / s.bpm / this.rate, t = Math.max(now, this.next), n = s.bars.length, bar = Math.floor(this.step / 8) % n, i = this.step % 8, c = s.ch[bar], w = s.bars[bar][i], up = this.up;
      if (w !== '-' && w !== '.') { let len = 1; while (i + len < 8 && s.bars[bar][i + len] === '-') len++; this.note(s.lead, hz(midi(w) + up), t, len * e, s.lead === 'triangle' ? .1 : .075); if (s.lead === 'triangle') this.note('sine', hz(midi(w) + 12 + up), t, e, .025); }
      if (i % 2 === 0 || i === 3 || i === 7) this.note('triangle', hz(36 + (c[0] + 12) % 12 + (i === 3 || i === 7 ? 12 : 0) + up), t, e * .9, .17);
      this.note('square', hz(60 + (c[[0, 1, 2, 1][i % 4]] + 12) % 12 + up), t, e * .5, .022);
      if (!this.soft) { if (i % 4 === 0) this.kick(t); if (i % 4 === 2) this.hit(t, .12, 1500, .1); this.hit(t, .035, 7000, i % 2 ? .05 : .025); }
      this.step++; this.next += e;
    }
  }
}
