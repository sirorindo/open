// まほうモードの「形の判定」。画面や カメラには関係しない、ただの計算だけ。
// pts=[{x,y}…] 手首が通った点、S=肩はば(px)。かえすもの: { kind, shape, why, … }
//   kind: "fire"(まる) / "thunder"(さんかく) / "ice"(ほし・たてせん) / "weak"(へなちょこ)
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pathLen = P => { let L = 0; for (let i = 1; i < P.length; i++) L += dist(P[i - 1], P[i]); return L; };

function smooth3(P) {
  if (P.length < 5) return P.slice();
  return P.map((p, i) => {
    if (i === 0 || i === P.length - 1) return p;
    return { x: (P[i - 1].x + p.x * 2 + P[i + 1].x) / 4, y: (P[i - 1].y + p.y * 2 + P[i + 1].y) / 4 };
  });
}

export function resample(pts, n, closed) {
  const P = pts.slice(); if (closed) P.push(P[0]);
  const L = pathLen(P); if (L < 1e-6) return null;
  const I = L / (closed ? n : n - 1); let D = 0; const out = [P[0]];
  for (let i = 1; i < P.length; i++) {
    let a = P[i - 1]; const b = P[i]; let d = dist(a, b);
    while (D + d >= I && d > 0) {
      const t = (I - D) / d; const q = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
      out.push(q); a = q; d = dist(a, b); D = 0;
    }
    D += d;
  }
  while (out.length < n) out.push(P[P.length - 1]);
  out.length = n; return out;
}

function segCross(a, b, c, d) {
  const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return (o(a, b, c) > 0) !== (o(a, b, d) > 0) && (o(c, d, a) > 0) !== (o(c, d, b) > 0);
}

export const TUNE = { corner: 52, closed: 0.5, roundMax: 0.30, minSize: 0.7, lineStraight: 0.7 };

export function recognize(raw, S) {
  if (!raw || raw.length < 6) return { kind: "weak", shape: "none", why: "short" };
  const P = smooth3(smooth3(raw));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const w = x1 - x0, h = y1 - y0, D = Math.hypot(w, h), L = pathLen(P);
  const info = { D, L, w, h };
  if (D < TUNE.minSize * S) return { kind: "weak", shape: "none", why: "small", ...info };
  const gap = dist(P[0], P[P.length - 1]);
  const closure = gap / D, straight = gap / L;
  info.closure = closure; info.straight = straight;
  // たてせん：まっすぐで、よこより たて
  if (straight > TUNE.lineStraight && Math.abs(P[P.length - 1].y - P[0].y) > 1.8 * Math.abs(P[P.length - 1].x - P[0].x) && L > 1.0 * S)
    return { kind: "ice", shape: "line", why: "line", ...info };
  if (closure > TUNE.closed) return { kind: "weak", shape: "none", why: "open", ...info };

  const N = 64, k = 4, poly = resample(P, N, true); if (!poly) return { kind: "weak", shape: "none", why: "flat", ...info };
  const ang = poly.map((p, i) => {
    const a = poly[(i - k + N) % N], b = poly[(i + k) % N];
    const v1 = { x: p.x - a.x, y: p.y - a.y }, v2 = { x: b.x - p.x, y: b.y - p.y };
    return Math.abs(Math.atan2(v1.x * v2.y - v1.y * v2.x, v1.x * v2.x + v1.y * v2.y)) * 180 / Math.PI;
  });
  let corners = 0;
  for (let i = 0; i < N; i++) {
    if (ang[i] < TUNE.corner) continue;
    let top = true;
    for (let j = -k; j <= k; j++) { if (j && (ang[(i + j + N) % N] > ang[i] || (ang[(i + j + N) % N] === ang[i] && j < 0))) { top = false; break; } }
    if (top) corners++;
  }
  // 線が交わる場所（近いものは1つにまとめる）：ほしは はなれた 4〜5か所で まじわる
  const xs = [];
  for (let i = 0; i < N; i++) for (let j = i + 2; j < N; j++) {
    if (i === 0 && j >= N - 1) continue;
    const a = poly[i], b = poly[(i + 1) % N], c = poly[j], d = poly[(j + 1) % N];
    if (segCross(a, b, c, d)) { const m = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }; if (!xs.some(q => dist(q, m) < 0.22 * D)) xs.push(m); }
  }
  const cross = xs.length;
  let cx = 0, cy = 0; for (const p of poly) { cx += p.x; cy += p.y; } cx /= N; cy /= N;
  const rs = poly.map(p => Math.hypot(p.x - cx, p.y - cy)), rm = rs.reduce((a, b) => a + b) / N;
  const round = Math.sqrt(rs.reduce((a, r) => a + (r - rm) ** 2, 0) / N) / rm;
  Object.assign(info, { corners, cross, round, cx, cy });
  if (cross >= 4 || corners >= 5) return { kind: "ice", shape: "star", why: "star", ...info };
  if (corners === 3 || corners === 4) return { kind: "thunder", shape: "triangle", why: "triangle", ...info };
  if (corners <= 2 && round < TUNE.roundMax) return { kind: "fire", shape: "circle", why: "circle", ...info };
  return { kind: "weak", shape: "none", why: "unknown", ...info };
}
