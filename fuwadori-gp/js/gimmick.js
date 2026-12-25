// コースの仕掛け。時刻と場所だけで決まる（乱数なし・three.js なし）。前へ押すだけで、止めない・横へ押さない
export const GIMMICKS = {
  'sky-harbor': { kind: 'wind', from: 885, len: 80, half: 7, push: 12, slow: 0, air: true, lead: 12 },
  'neon-factory': { kind: 'belt', from: 1306, len: 72, half: 7, push: 13, slow: 3, lead: 40 },
  'starlight-castle': { kind: 'beam', from: 1495, len: 80, half: 5, push: 13, slow: 0, wide: 3.2, swing: 4.6 },
};
export const inZone = (g, T, s, pad = 0) => { let d = s - g.from; if (d < -pad) d += T.L; if (d >= T.L - pad) d -= T.L; return d >= -pad && d <= g.len ? d : null; };
// 左右の切り替え：-1〜1（正＝side の側が速い）。half 秒ごとに .5 秒かけて入れ替わる
export const phase = (g, t) => { const p = ((t % (g.half * 2)) + g.half * 2) % (g.half * 2), e = Math.min(1, (p % g.half) / .5); return (p < g.half ? 1 : -1) * (2 * e - 1); };
export const beamLat = (g, t) => g.side * g.swing * Math.sin(t * Math.PI / g.half);
export function flow(g, T, k, t) {
  if (inZone(g, T, k.s) === null || k.respawn > 0 || (!k.grounded && !g.air)) return 0;
  if (g.kind === 'beam') return Math.abs(k.lat - beamLat(g, t)) < g.wide ? g.push : 0;
  const a = Math.max(-1, Math.min(1, k.lat / 1.2)) * g.side * phase(g, t); return g.slow + (g.push - g.slow) * (a + 1) / 2;
}
export function ride(g, T, k, t, dt, ev) {
  const v = flow(g, T, k, t); if (v > 0) { k.x += T.tx[k.i] * v * dt; k.z += T.tz[k.i] * v * dt; }
  const on = v > g.push * .6; if (on && k.rideLap !== k.lap) { k.rideLap = k.lap; k.stats.rides = (k.stats.rides || 0) + 1; ev('ride', k); }
}
// CPU がねらう横の位置。着くころの時刻で読む。乗るかどうかは周回と番号で決める
export function aim(g, T, k, t, skill) {
  const d = inZone(g, T, k.s, g.lead ?? 70); if (d === null || !k.grounded || (k.lap * 3 + k.id * 7) % 10 >= skill * 10) return null;
  const at = t + Math.max(0, -d) / 40; return g.kind === 'beam' ? beamLat(g, at + .25) : g.side * Math.sign(phase(g, at) || 1) * (3 + k.id % 3);
}
