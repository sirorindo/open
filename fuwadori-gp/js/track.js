// コースの形。three.js に頼らないので、Node だけで走りを試せる。
// 向きの約束：heading h の前方 = (sin h, cos h)、右 = (-cos h, sin h)
export const wrapPi = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
import { GIMMICKS } from './gimmick.js';
const DS = 2; // サンプル間隔

export const SKY_HARBOR = {
  id: 'sky-harbor', theme: 'sky-harbor', short: 'スカイ', rank: 'しょきゅう', name: 'スカイ・ハーバー', shoulder: 3,
  // x, z, 高さ, 道幅
  points: [
    [0, -70, 0, 22], [0, 0, 0, 22], [0, 80, 0, 22], [12, 135, 0, 21], [52, 165, 1, 20], [95, 145, 2, 20],
    [112, 100, 3, 19], [135, 60, 4, 19], [180, 50, 5, 19], [215, 80, 6, 19], [222, 130, 7, 19], [250, 170, 8, 19],
    [295, 170, 9, 20], [318, 130, 9, 21], [318, 70, 9, 22], [318, 10, 9, 22], [318, -50, 6, 26], [314, -110, 3, 24],
    [290, -155, 2, 21], [245, -165, 1, 20], [212, -135, 0, 19], [200, -95, 0, 19], [170, -65, 0, 19], [130, -75, 0, 19],
    [105, -115, 0, 19], [70, -150, 0, 20], [28, -135, 0, 21],
  ],
  // u = 制御点の番号（小数可）
  jumps: [
    { u: 15.25, len: 22, h: 3.9, gap: 38 },          // 大ジャンプ（道が切れている）
    { u: 7.7, len: 12, h: 2.4, gap: 0 },             // 小さなこぶ
  ],
  pads: [{ u: 2.2, lat: 0 }, { u: 14.3, lat: 0 }, { u: 21.6, lat: -4 }, { u: 9.6, lat: 4.5 }],
  startU: 1.4,
};

export function buildTrack(def) {
  const P = def.points, n = P.length, raw = [];
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n; i++) for (let j = 0; j < 40; j++) {
    const q = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]], t = j / 40;
    raw.push([0, 1, 2, 3].map(k => cr(q[0][k], q[1][k], q[2][k], q[3][k], t)).concat(i + t));
  }
  // 等間隔に取り直す
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[raw.length], N = Math.round(L / DS), step = L / N;
  const mk = () => new Float32Array(N), x = mk(), z = mk(), y = mk(), w = mk(), tx = mk(), tz = mk(), slope = mk(), curv = mk(), ang = mk(), gap = new Uint8Array(N);
  let k = 0;
  for (let i = 0; i < N; i++) {
    const s = i * step; while (cum[k + 1] < s) k++;
    const f = (s - cum[k]) / (cum[k + 1] - cum[k]), a = raw[k], b = raw[(k + 1) % raw.length];
    x[i] = a[0] + (b[0] - a[0]) * f; z[i] = a[1] + (b[1] - a[1]) * f; y[i] = a[2] + (b[2] - a[2]) * f; w[i] = a[3] + (b[3] - a[3]) * f;
  }
  const I = i => ((i % N) + N) % N;
  const uToS = u => { const r = Math.floor((u % n) * 40), f = (u % n) * 40 - r; return cum[r] + (cum[r + 1] - cum[r]) * f; };
  const startS = uToS(def.startU);
  const jumps = def.jumps.map(j => {
    const e = Math.round(uToS(j.u) / step), c = Math.round(j.len / step), g = Math.round(j.gap / step);
    for (let q = 0; q <= c; q++) { const t = q / c; y[I(e - c + q)] += j.h * t * t * (1.6 - .6 * t); }
    for (let q = 1; q <= g; q++) gap[I(e + q)] = 1;
    return { ...j, end: I(e) * step, endI: I(e), landI: I(e + g + 1), landS: I(e + g + 1) * step, startI: I(e - c) };
  });
  for (let i = 0; i < N; i++) {
    const a = I(i - 1), b = I(i + 1), dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l; ang[i] = Math.atan2(dx, dz);
    // 坂は手前との差で見る（ジャンプ台の先で下り坂にならない）
    slope[i] = (y[i] - y[a]) / step;
  }
  for (let i = 0; i < N; i++) { let c = 0; for (let q = -3; q < 3; q++) c += wrapPi(ang[I(i + q + 1)] - ang[I(i + q)]); curv[i] = c / (6 * step); }
  const T = {
    def, gim: { ...GIMMICKS[def.theme], side: def.flip ? -1 : 1 }, name: def.name, L, N, step, x, y, z, w, tx, tz, ang, slope, curv, gap, jumps, startS, shoulder: def.shoulder, I,
    pads: def.pads.map(p => ({ s: uToS(p.u), lat: p.lat })), rings: [],
    // いちばん近い場所をさがす（前回の場所の近くだけ見る）
    locate(px, pz, hint, out = {}) {
      let best = 1e9, bi = hint;
      for (let q = -14; q <= 14; q++) { const i = I(hint + q), d = (px - x[i]) ** 2 + (pz - z[i]) ** 2; if (d < best) { best = d; bi = i; } }
      const dx = px - x[bi], dz = pz - z[bi], f = dx * tx[bi] + dz * tz[bi];
      out.i = bi; out.f = f; out.s = (bi * step + f + L) % L; out.lat = dx * -tz[bi] + dz * tx[bi]; // 右が＋
      return out;
    },
    groundY(i, f) { const j = f >= 0 ? I(i + 1) : I(i - 1); if (gap[i]) return -1e3; if (gap[j] || Math.abs(y[j] - y[i]) > 1.4) return y[i] + slope[i] * f; return y[i] + (y[j] - y[i]) * Math.min(1, Math.abs(f) / step); },
    at(s, lat = 0) { s = ((s % L) + L) % L; const i = Math.floor(s / step) % N, f = s - i * step; return { i, x: x[i] + tx[i] * f - tz[i] * lat, y: y[i], z: z[i] + tz[i] * f + tx[i] * lat, h: ang[i] }; },
    curvAhead(i, from, to) { let c = 0, m = 0; for (let d = from; d < to; d += step * 2) { c += curv[I(i + Math.round(d / step))]; m++; } return c / m; },
  };
  // 風の輪：大ジャンプの上。滑空すると通りやすい高さに置く
  const J = jumps[0];
  [[14, 0, 3.4], [30, -3, 4.6], [48, 3, 4.6]].forEach(([d, lat, up], id) => { const p = T.at(J.end + d, lat); T.rings.push({ id, x: p.x, y: y[J.endI] + up, z: p.z, h: p.h }); });
  return T;
}
