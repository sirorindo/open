// 1レースの進行（カウントダウン・周回・順位・ゴール）。画面とは切り離してある。
import { stepKart, collide, makeKart, DT } from './physics.js';
import { makeBrain, think } from './ai.js';
import { wrapPi } from './track.js';
import { ItemWorld } from './items.js';
import { thinkItem } from './aiitems.js';
import { ride, aim } from './gimmick.js';
export const COUNT = 3.6;
export class Race {
  constructor(track, { count = 8, laps = 3, level = 'normal', seed = 1, mul = null, order = null, playerSlot = null, items = null, gim = false, ev = () => { } } = {}) {
    this.gim = gim ? track.gim : null;
    this.track = track; this.laps = laps; this.t = -COUNT; this.ev = ev; this.over = false;
    const slot = playerSlot ?? count - 1; this.karts = [];
    let s = 0; for (let i = 0; i < count; i++) { this.karts.push(makeKart(i, track, i === 0 ? slot : (s === slot ? ++s : s))); if (i) s++; }
    this.player = this.karts[0]; this.brains = this.karts.map((_, i) => makeBrain(seed * 31 + i + 1, i ? level : 'normal')); if (mul) this.brains.forEach((b, i) => { if (i) b.lv = { ...b.lv, mul }; }); // order＝速さの個人差の並び（グランプリでは3レース同じにする）
    this.order = [...this.karts]; // items = 'standard'・'chaos'・'technique'。なしなら走りだけ（Phase 1）
    this.items = items ? new ItemWorld(track, this.karts, { preset: items, seed, ev }) : null;
    // 速さの個人差（±4%）を、ならび順と関係なくばらす。同じ人がいつも速くはならない
    const n = count - 1, sh = 1 + (order ?? seed) % n; let g = [...Array(n).keys()].map(i => (i * (n % 3 ? 3 : 2) + sh) % n); if (new Set(g).size < n) g = [...Array(n).keys()];
    g.forEach((r, i) => { this.brains[i + 1].spread = n > 1 ? (r / (n - 1) - .5) * .08 : 0; });
  }
  // inp がないとき（ゴールのあと・見本）は CPU が代わりに走る
  step(inp) {
    const T = this.track; this.t += DT;
    if (this.t < 0) {
      for (const k of this.karts) { k.px = k.x; k.py = k.y; k.pz = k.z; k.ph = k.h; }
      const p = this.player; if (inp?.charge) p.startCharge += DT; else p.startCharge = 0; p.held = !!inp?.charge;
      return;
    }
    if (!this.started) {
      this.started = true; this.ev('go');
      const p = this.player, c = p.startCharge; // 「2」のあと〜「1」で押しはじめるとスタートダッシュ
      if (c > .25 && c < 1.7) { p.boost = 1.1; p.boostLv = 2; p.v = 14; this.ev('startdash', p, 2); }
      this.karts.forEach((k, i) => { if (i && this.brains[i].rnd() < this.brains[i].lv.drift * .5) { k.boost = .7; k.boostLv = 1; } });
    }
    for (const k of this.karts) {
      if (this.gim) this.brains[k.id].aim = aim(this.gim, T, k, this.t, this.brains[k.id].lv.glide);
      const auto = k !== this.player || k.finish || !inp, i = auto ? think(this.brains[k.id], k, T, this.karts, this.t + k.id, k === this.player ? k.dist : this.player.dist) : inp;
      if (k === this.player) k.mul = inp?.helped ? .955 : 1; // おたすけ中は少しだけ遅い（チャージを使うと取り返せる）
      stepKart(k, i, T, DT, this.ev); if (this.gim) ride(this.gim, T, k, this.t, DT, this.ev);
      while (k.dist >= (k.lap + 1) * T.L && !k.finish) {
        const lt = this.t - k.lapStart; k.laps.push(lt); k.lapStart = this.t; k.lap++;
        if (k.lap >= this.laps) { k.finish = this.t; k.final = { ...k.stats }; this.ev('finish', k); } else this.ev('lap', k, lt);
      }
    }
    collide(this.karts, this.ev);
    if (this.items) {
      this.items.step(DT);
      for (const k of this.karts) if (!k.finish) {
        if (k === this.player && inp) { if (inp.use && !this.usePrev) this.items.use(k, !!inp.back); this.usePrev = !!inp.use; }
        else { const u = thinkItem(this.brains[k.id], k, this.items, DT); if (u) this.items.use(k, u === 'back'); }
      }
    }
    this.order.sort((a, b) => (a.finish && b.finish) ? a.finish - b.finish : a.finish ? -1 : b.finish ? 1 : b.dist - a.dist);
    this.order.forEach((k, i) => { if (!k.finish || !k.fixed) { k.rank = i + 1; if (k.finish) k.fixed = true; } });
    this.over = this.karts.every(k => k.finish);
  }
}
// おたすけハンドル：コースの向きへ少しだけ手を貸す
export function assist(inp, k, T) {
  const c = T.at(k.s + 10 + k.v * .3, k.lat * .3), err = wrapPi(Math.atan2(c.x - k.x, c.z - k.z) - k.h), a = Math.max(-1, Math.min(1, -err * 2.4));
  return { ...inp, helped: true, steer: Math.max(-1, Math.min(1, inp.steer * .55 + a * .75)) };
}
