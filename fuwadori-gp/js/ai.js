// CPU。人と同じ操作（ハンドル・チャージ）だけで走る。
import { wrapPi } from './track.js';
import { chargeLevel, P } from './physics.js';
export const LEVELS = {
  auto: { name: 'おまかせ', mul: .80, drift: .5, goal: 1, wobble: 2.5, glide: .6, wait: .10, chase: .08, soft: 400, far: 500, itemWait: 2 }, // mul は1レースごとに変わる（auto.js）
  easy: { name: 'やさしい', mul: .82, drift: .25, goal: 1, wobble: 3.2, glide: .4, wait: .10, chase: .03, soft: 600, itemWait: 2.4 },
  normal: { name: 'ふつう', mul: .90, drift: .7, goal: 1, wobble: 2, glide: .8, wait: .05, chase: .04, itemWait: 1.3 },
  hard: { name: 'つよい', mul: .92, drift: 1, goal: 2, wobble: 1, glide: 1, wait: .02, chase: .04, itemWait: .8 },
};
export function makeBrain(seed, level) {
  let r = seed * 7919 + 13; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; rnd();
  return { lv: LEVELS[level], rnd, base: (rnd() - .5) * 8, ph: rnd() * 6, hold: false, holdT: 0, decide: 0, use: false, glide: false, spread: 0, out: { steer: 0, charge: false, brake: false, pitch: 0 } };
}
export function think(b, k, T, ks, t, playerDist) {
  const o = b.out, c = T.curvAhead(k.i, 8, 34), near = T.curvAhead(k.i, 0, 12), look = 9 + k.v * .3;
  // 接戦の補正：先に行きすぎたら少し待つ（wait）、離されたら少し追う（chase）。どちらも10%以内
  const gap = playerDist - k.dist, band = Math.max(-b.lv.wait, Math.min(b.lv.chase, Math.sign(gap) * Math.max(0, Math.abs(gap) - 25) / (gap < 0 ? b.lv.soft || 1400 : b.lv.far || 1400)));
  k.mul = b.lv.mul * (1 + band + b.spread);
  let lat = b.base * .7 + Math.sin(t * .5 + b.ph) * b.lv.wobble * .6 - Math.max(-5, Math.min(5, c * 150)); // 内側へ寄る（右が＋、左曲がりが c＋）
  if (b.aim != null) lat = lat * .15 + b.aim * .85;
  for (const q of ks) if (q !== k) { let d = q.dist - k.dist; if (d > 0 && d < 9 && Math.abs(q.lat - k.lat) < 3) lat += (k.lat >= q.lat ? 1 : -1) * 3.2; }
  const m = T.w[k.i] / 2 - 2.2; lat = Math.max(-m, Math.min(m, lat));
  const p = T.at(k.s + look, lat), want = Math.atan2(p.x - k.x, p.z - k.z), err = wrapPi(want - (k.h * .5 + (k.h + wrapPi(k.dir - k.h)) * .5));
  o.steer = Math.max(-1, Math.min(1, -err * 3));
  // 曲がり角ごとにドリフトするか決める
  const corner = Math.abs(c) > .016;
  if (corner && !b.in) { b.in = true; b.use = b.rnd() < b.lv.drift; } if (!corner && Math.abs(near) < .012) b.in = false;
  const jumpSoon = T.jumps.some(j => { let d = j.end - k.s; if (d < 0) d += T.L; return d < 26 && j.gap; });
  if (jumpSoon && !b.js) { b.js = true; b.glide = b.rnd() < b.lv.glide; } if (!jumpSoon && k.grounded) b.js = false;
  if (!k.grounded) o.charge = b.glide && k.airT < 1.7;
  else if (jumpSoon) o.charge = b.glide;
  else o.charge = b.in && b.use && !(chargeLevel(k.charge) >= b.lv.goal && Math.abs(near) < .02) && !(k.charge >= P.levels[2]);
  o.pitch = 0; o.brake = false;
  return o;
}
