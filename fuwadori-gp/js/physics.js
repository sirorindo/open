// 走りの計算（毎秒60回の固定きざみ）。画面とは切り離してある。
import { wrapPi } from './track.js';
export const DT = 1 / 60;
export const P = {
  max: 40, accel: 17, boostAccel: 85, decel: 15, offDecel: 38,
  turn: 1.18, driftTurn: 1.8, airTurn: .95, grip: 9, driftGrip: 5, airGrip: 4,
  gravity: 24, glideGravity: 12.5,
  boostMul: 1.38, chargeMul: .97, offMul: .6,
  levels: [.55, 1.25, 2.1], boostT: [.55, 1.05, 1.7], chargeMax: 2.4,
  radius: 1.5, edgeHelp: 1.1,
};
export const chargeLevel = c => c >= P.levels[2] ? 3 : c >= P.levels[1] ? 2 : c >= P.levels[0] ? 1 : 0;

export function makeKart(id, track, slot) {
  const row = Math.floor(slot / 2), lat = (slot % 2 ? 1 : -1) * 4.2, s = track.startS - 8 - slot * 4.5, p = track.at(s, lat);
  return {
    id, x: p.x, y: p.y, z: p.z, h: p.h, dir: p.h, v: 0, vy: 0, px: p.x, py: p.y, pz: p.z, ph: p.h, steer: 0, row,
    i: p.i, f: 0, s, lat, dist: s - track.startS, lap: 0, lapStart: 0, laps: [], finish: 0, rank: slot + 1,
    grounded: true, held: false, charge: 0, boost: 0, boostLv: 0, glide: false, airT: 0, glideT: 0, off: false, respawn: 0, mul: 1,
    ringDone: {}, padCd: 0, bumpCd: 0, startCharge: 0, wrong: 0, stats: { drift: 0, boosts: 0, best: 0, rings: 0, falls: 0, bumps: 0 },
  };
}
const giveBoost = (k, t, lv, ev, kind) => { k.boost = Math.max(k.boost, t); k.boostLv = lv; k.stats.boosts++; ev(kind, k, lv); };
const loc = {}, SPIN = { steer: 0, charge: false, brake: false, pitch: 0 };

// inp = {steer -1..1（右＋）, charge, brake, pitch -1..1（上＋）}
export function stepKart(k, inp, T, dt, ev) {
  k.px = k.x; k.py = k.y; k.pz = k.z; k.ph = k.h;
  if (k.respawn > 0) {
    k.respawn -= dt;
    if (k.respawn <= 0) {
      const p = T.at(k.backS, 0); let d = p.i * T.step - k.s; if (d < -T.L / 2) d += T.L; if (d > T.L / 2) d -= T.L;
      Object.assign(k, { x: p.x, y: p.y + 3, z: p.z, h: p.h, dir: p.h, v: 14, vy: 0, i: p.i, s: p.i * T.step, lat: 0, charge: 0, boost: 0, grounded: false, glide: false, px: p.x, py: p.y + 3, pz: p.z, ph: p.h, respawn: 0, glideT: 0, airT: 0, wrong: 0, off: false });
      k.dist += d; ev('respawn', k);
    }
    return;
  }
  if (k.spin > 0) inp = SPIN; // アイテムに当たって回っている間は操作できない（アイテムなしのときは spin がない）
  k.steer += (inp.steer - k.steer) * Math.min(1, dt * 10);
  const st = k.steer, held = !!inp.charge;
  k.padCd -= dt; k.bumpCd -= dt; k.boost = Math.max(0, k.boost - dt);
  const lv0 = chargeLevel(k.charge);
  if (k.grounded) {
    k.glide = false;
    if (held) {
      if (k.v > 9) k.charge = Math.min(P.chargeMax, k.charge + dt * (.5 + .75 * Math.min(1, Math.abs(st) * 1.3)));
      if (Math.abs(st) > .3) k.stats.drift += dt;
    } else if (k.charge > 0) { if (lv0) giveBoost(k, P.boostT[lv0 - 1], lv0, ev, 'boost'); k.charge = 0; }
  } else { k.glide = held && k.airT > .08; if (k.glide) k.glideT += dt; }
  const lv1 = chargeLevel(k.charge); if (lv1 > lv0 && held) ev('charge', k, lv1);
  k.held = held;

  // 速さ
  const hold = held && k.grounded, boosting = k.boost > 0;
  let target = P.max * k.mul * (boosting ? P.boostMul : 1) * (hold ? P.chargeMul : 1) * (k.off && !boosting && k.grounded ? P.offMul : 1);
  if (k.spin > 0) target *= .3; else if (k.small > 0) target *= .78;
  if (inp.brake && k.grounded) target = -8;
  if (k.glide) target *= 1 - .1 * (inp.pitch || 0);
  if (!k.grounded && !k.glide) target = Math.max(target, k.v - 4);
  const up = boosting ? P.boostAccel : P.accel, down = inp.brake ? 42 : (k.off && k.grounded ? P.offDecel : P.decel);
  k.v += Math.max(-down * dt, Math.min(up * dt, target - k.v));

  // 曲がる
  const rate = (k.grounded ? (hold ? P.driftTurn : P.turn) : P.airTurn) * Math.min(1, Math.abs(k.v) / 11) * Math.sign(k.v || 1);
  k.h -= st * rate * dt;
  const diff = wrapPi(k.h - k.dir);
  k.dir += diff * Math.min(1, dt * (k.grounded ? (hold ? P.driftGrip : P.grip) : P.airGrip));
  k.v -= Math.abs(diff) * k.v * (hold ? .05 : .2) * dt;
  k.x += Math.sin(k.dir) * k.v * dt; k.z += Math.cos(k.dir) * k.v * dt;

  // コース上の場所
  T.locate(k.x, k.z, k.i, loc);
  let ds = loc.s - k.s; if (ds > T.L / 2) ds -= T.L; if (ds < -T.L / 2) ds += T.L;
  k.dist += ds; k.s = loc.s; k.i = loc.i; k.f = loc.f; k.lat = loc.lat;
  k.wrong = Math.cos(k.h - T.ang[k.i]) < -.3 && k.v > 5 ? k.wrong + dt : 0;
  // 逆向きのままだと左右だけでは戻れないので、2秒で前向きに置き直す
  if (k.wrong > 2 && k.grounded && !T.gap[k.i]) { k.backS = k.s; k.respawn = .5; k.glide = false; k.stats.turns = (k.stats.turns || 0) + 1; ev('turn', k); return; }

  // 柵
  const half = T.w[k.i] / 2, lim = half + T.shoulder - P.radius * .75;
  if (Math.abs(k.lat) > lim) {
    const sd = Math.sign(k.lat), ov = Math.abs(k.lat) - lim, rx = -T.tz[k.i], rz = T.tx[k.i];
    k.x -= rx * sd * ov; k.z -= rz * sd * ov; k.lat = sd * lim;
    const a = wrapPi(k.dir - T.ang[k.i]), into = -Math.sin(a) * sd; // 柵へ向かう成分
    if (into > 0) {
      const fwd = Math.cos(a) >= 0 ? T.ang[k.i] : T.ang[k.i] + Math.PI;
      if (into > .2 && k.bumpCd <= 0) { k.v *= 1 - .45 * into; k.bumpCd = .4; k.stats.bumps++; ev('bump', k, into); }
      k.dir = fwd + sd * .06; k.h += wrapPi(fwd - k.h) * Math.min(1, dt * 7);
    }
  }
  k.off = Math.abs(k.lat) > half + .2;
  // 道の端で外を向いているときは、少しだけ道なりに向ける（柵にぶつかる前のやさしい助け）
  if (k.grounded && Math.abs(k.lat) > half - 1.5) { const a = wrapPi(k.dir - T.ang[k.i]), out = -Math.sin(a) * Math.sign(k.lat); if (out > 0 && Math.cos(a) > 0) { const t = Math.min(Math.abs(a), P.edgeHelp * dt) * Math.sign(a); k.dir -= t; k.h -= t * .7; } }

  // 上下
  const g = T.groundY(k.i, k.f), pit = inp.pitch || 0;
  if (k.grounded) {
    const ny = k.y + k.vy * dt;
    if (g < ny - .5) { k.grounded = false; k.airT = 0; k.glideT = 0; k.y = ny; if (k.vy > 2) ev('jump', k); }
    else { k.y = g; k.vy = T.slope[k.i] * k.v * Math.cos(wrapPi(k.dir - T.ang[k.i])); }
  } else {
    k.airT += dt;
    if (k.glide) { k.vy -= (P.glideGravity - pit * 6) * dt; k.vy = Math.max(k.vy, pit > .3 ? -4 : pit < -.3 ? -20 : -8); }
    else k.vy -= P.gravity * dt;
    k.y += k.vy * dt;
    if (k.y <= g && k.y > g - 2) {
      const hard = -k.vy; k.y = g; k.grounded = true; k.vy = 0; ev('land', k, hard);
      if (k.glideT > .5) giveBoost(k, .6, 1, ev, 'landboost');
      k.airT = 0; k.glide = false;
    } else {
      let ref = T.y[k.i]; if (k.y < ref - 14) { k.respawn = 1.1; k.stats.falls++; let i = T.I(k.i + 3), c = 0; while ((T.gap[i] || T.gap[T.I(i - 3)]) && c++ < 60) i = T.I(i + 1); k.backS = i * T.step; k.glide = false; ev('fall', k); return; }
    }
  }
  // 加速板
  if (k.grounded && k.padCd <= 0) for (const p of T.pads) { let d = k.s - p.s; if (Math.abs(d) < 3 && Math.abs(k.lat - p.lat) < 3.4) { k.padCd = .8; giveBoost(k, .8, 2, ev, 'pad'); } }
  // 風の輪
  if (!k.grounded) for (const r of T.rings) if (k.ringDone[r.id] !== k.lap && (k.x - r.x) ** 2 + (k.y + 1 - r.y) ** 2 + (k.z - r.z) ** 2 < 20) { k.ringDone[r.id] = k.lap; k.stats.rings++; k.vy = Math.max(k.vy, 1); giveBoost(k, .7, 2, ev, 'ring'); }
}

// ぶつかり合い
export function collide(ks, ev) {
  for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) {
    const p = ks[a], q = ks[b]; if (p.respawn > 0 || q.respawn > 0 || Math.abs(p.y - q.y) > 2) continue;
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), m = P.radius * 2; if (d >= m || d < 1e-4) continue;
    const o = (m - d) / 2 * .6, nx = dx / d, nz = dz / d; p.x -= nx * o; p.z -= nz * o; q.x += nx * o; q.z += nz * o;
    if (p.bumpCd <= 0 && q.bumpCd <= 0) { p.bumpCd = q.bumpCd = .35; ev('touch', p, q); }
  }
}
