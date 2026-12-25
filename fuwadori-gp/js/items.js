// アイテムのルール（仕様 5章）。画面とは切り離してある。Phase 2 で画面につなぐ
// 強さの順：無敵（スターオーラ）＞ バリアシールド ＞ 被弾直後の無敵 ＞ 通常被弾
import { wrapPi } from './track.js';
import { P } from './physics.js';
export const ITEMS = {
  turbo: { name: 'ターボキャンディ', type: '加速' }, triple: { name: 'トリプルキャンディ', type: '加速' }, bomb: { name: 'エネルギーボム', type: '攻撃' },
  rocket: { name: 'ホーミングロケット', type: '攻撃' }, wave: { name: 'ショックウェーブ', type: '攻撃' }, slime: { name: 'バナナスライム', type: '罠' },
  shield: { name: 'バリアシールド', type: '防御' }, star: { name: 'スターオーラ', type: '無敵' }, thunder: { name: 'サンダーボルト', type: '全体' },
};
export const RULE = { invulnerable: 1.2, spin: 1.1, shield: 5, star: 6, small: 4, boxBack: 4, waveR: 13, bombV: 66, rocketV: 60, hitR: 2.6 };
// 出やすさ [先頭, 真ん中, 最後尾]。あいだは直線でつなぐ
const W = {
  standard: { turbo: [2, 5, 3], triple: [0, 2, 5], bomb: [2, 4, 2], rocket: [0, 3, 3], wave: [2, 2, 1], slime: [6, 2, 0], shield: [5, 2, 1], star: [0, .5, 3], thunder: [0, .1, 1] },
  chaos: { turbo: [1, 2, 1], triple: [0, 2, 4], bomb: [4, 6, 3], rocket: [1, 6, 5], wave: [3, 4, 2], slime: [6, 3, 0], shield: [3, 1, 0], star: [0, 1, 5], thunder: [0, .5, 2.5] },
  technique: { turbo: [4, 7, 5], triple: [1, 4, 7], bomb: [1, 1, .5], rocket: [0, .5, .5], wave: [1, 1, 0], slime: [3, 1, 0], shield: [7, 5, 3], star: [0, .3, 1.5], thunder: [0, 0, 0] },
};
export function odds(rank, count, preset = 'standard') {
  const p = count > 1 ? (rank - 1) / (count - 1) * 2 : 1, i = Math.min(1, Math.floor(p)), f = p - i, o = {}; let sum = 0;
  for (const [k, w] of Object.entries(W[preset])) sum += o[k] = w[i] + (w[i + 1] - w[i]) * f; for (const k in o) o[k] /= sum; return o;
}
export function draw(rank, count, preset, rnd) { let r = rnd(); const o = odds(rank, count, preset); for (const k in o) if ((r -= o[k]) < 0) return k; return 'turbo'; }

export class ItemWorld {
  constructor(track, karts, { preset = 'standard', seed = 1, ev = () => { } } = {}) {
    let r = (seed * 48271 + 11) % 2147483647; this.rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    Object.assign(this, { T: track, karts, preset, ev, shots: [], traps: [], id: 0, boxes: [] });
    for (const k of karts) Object.assign(k, { item: null, stock: 0, shield: 0, star: 0, inv: 0, spin: 0, small: 0, kos: 0 });
    for (const f of [.13, .37, .62, .86]) { const s = track.startS + track.L * f; for (const l of [-6, -2, 2, 6]) { const p = track.at(s, l); if (!track.gap[p.i]) this.boxes.push({ x: p.x, y: p.y + 1.4, z: p.z, wait: 0 }); } }
  }
  give(k, item) { k.item = item; k.stock = item === 'triple' ? 3 : 1; this.ev('item', k, item); }
  // 当たったかどうかを返す
  hit(k, by, kind) {
    if (k.star > 0 || k.respawn > 0) return false; if (k.shield > 0) { this.ev('guard', k, kind); return false; } if (k.inv > 0) return false;
    k.spin = RULE.spin; k.inv = RULE.spin + RULE.invulnerable; k.charge = 0; k.boost = 0; k.v *= .35; if (by && by !== k) by.kos++; this.ev('hit', k, kind, by); return true;
  }
  use(k, back = false) {
    if (!k.item || k.stock < 1 || k.spin > 0 || k.respawn > 0) return false; const it = k.item; if (--k.stock < 1) k.item = null; const dir = back ? k.h + Math.PI : k.h, sx = Math.sin(dir), cz = Math.cos(dir);
    if (it === 'turbo' || it === 'triple') { k.boost = Math.max(k.boost, 1.5); k.boostLv = 2; }
    if (it === 'bomb') this.shots.push({ id: ++this.id, type: it, by: k, x: k.x + sx * 3.4, y: k.y + .8, z: k.z + cz * 3.4, dir, i: k.i, life: 2.6, v: RULE.bombV * (back ? .6 : 1) });
    if (it === 'rocket') { const t = this.karts.filter(q => q.dist > k.dist && !q.finish).sort((a, b) => a.dist - b.dist)[0] || null; this.shots.push({ id: ++this.id, type: it, by: k, to: t, x: k.x + sx * 3.4, y: k.y + .8, z: k.z + cz * 3.4, dir: k.h, i: k.i, life: 6, v: Math.max(RULE.rocketV, k.v + 10) }); }
    if (it === 'slime') { const d = k.h + Math.PI, x = k.x + Math.sin(d) * 3.6, z = k.z + Math.cos(d) * 3.6, l = this.T.locate(x, z, k.i); if (!this.T.gap[l.i]) this.traps.push({ id: ++this.id, by: k, x, y: this.T.y[l.i], z, life: 45 }); }
    if (it === 'wave') { for (const q of this.karts) if (q !== k && near(q, k, RULE.waveR)) this.hit(q, k, it); this.traps = this.traps.filter(t => !near(t, k, RULE.waveR)); this.shots = this.shots.filter(t => t.by === k || !near(t, k, RULE.waveR)); }
    if (it === 'shield') k.shield = RULE.shield; if (it === 'star') { k.star = RULE.star; k.small = 0; }
    if (it === 'thunder') for (const q of this.karts) if (q !== k && !q.finish && !(q.star > 0) && !(q.shield > 0)) { q.small = RULE.small; q.item = null; q.stock = 0; q.charge = 0; this.ev('shrunk', q); }
    this.ev('use', k, it); return true;
  }
  step(dt) {
    const T = this.T;
    for (const k of this.karts) { for (const n of ['shield', 'star', 'inv', 'spin', 'small']) k[n] = Math.max(0, k[n] - dt); if (k.star > 0) { k.boost = Math.max(k.boost, .1); for (const q of this.karts) if (q !== k && near(k, q, P.radius * 2 + .5)) this.hit(q, k, 'star'); } }
    for (const b of this.boxes) { if (b.wait > 0) { b.wait -= dt; continue; } for (const k of this.karts) if (!k.finish && near(k, b, 2.7)) { b.wait = RULE.boxBack; if (!k.item) this.give(k, draw(k.rank, this.karts.length, this.preset, this.rnd)); this.ev('box', k); break; } }
    for (const s of this.shots) {
      s.px = s.x; s.py = s.y; s.pz = s.z; s.life -= dt; const l = T.locate(s.x, s.z, s.i); s.i = l.i;
      if (s.type === 'rocket') { // 遠いときは道なりに進み、近づいたら相手へ向かう
        const t = s.to && s.to.respawn <= 0 ? s.to : null, close = t && near(t, s, 24), p = close ? t : T.at(l.s + 14, t ? Math.max(-6, Math.min(6, t.lat)) : l.lat); s.dir += Math.max(-4.5 * dt, Math.min(4.5 * dt, wrapPi(Math.atan2(p.x - s.x, p.z - s.z) - s.dir))); }
      s.x += Math.sin(s.dir) * s.v * dt; s.z += Math.cos(s.dir) * s.v * dt; const g = T.gap[s.i] ? s.y : T.y[s.i] + .8; s.y += (g - s.y) * Math.min(1, dt * 14);
      if (Math.abs(l.lat) > T.w[l.i] / 2 + T.shoulder) s.life = 0;
      if (s.life > 0) for (const k of this.karts) if (k !== s.by && near(k, s, RULE.hitR)) { s.life = 0; this.hit(k, s.by, s.type); break; }
    }
    // 相殺：弾どうし、弾と罠
    for (const a of this.shots) if (a.life > 0) { for (const b of this.shots) if (b.id > a.id && b.life > 0 && a.by !== b.by && near(a, b, 2.4)) { a.life = b.life = 0; this.ev('clash', a); } for (const t of this.traps) if (a.life > 0 && t.life > 0 && near(a, t, 2.2)) { a.life = t.life = 0; this.ev('clash', a); } }
    for (const t of this.traps) { t.life -= dt; t.age = (t.age || 0) + dt; if (t.life > 0) for (const k of this.karts) if ((k !== t.by || t.age > 1) && k.grounded && near(k, t, 2)) { t.life = 0; this.hit(k, t.by, 'slime'); break; } }
    this.shots = this.shots.filter(s => s.life > 0); this.traps = this.traps.filter(t => t.life > 0);
  }
}
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 + ((a.y || 0) - (b.y || 0)) ** 2 * .5 < r * r;
