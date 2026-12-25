// コースごとの色と景色。c = { T, b（ふつうの材質）, glow（光る材質）, rnd, Mx, far, B（コースの広さ）, hub（道からいちばん離れた内側の場所）, scene, W }
import * as THREE from '../lib/three.module.js';
import { toon, Builder, G } from './toon.js';
const pick = (a, i) => a[Math.floor(i) % a.length];
// 場所をさがして置く。道の近くを優先する
function scatter(c, tries, max, r0, r1, put) { const { rnd, far, B } = c; let n = 0; for (let t = 0; t < tries && n < max; t++) { const x = B.x0 - 90 + rnd() * (B.x1 - B.x0 + 182), z = B.z0 - 95 + rnd() * (B.z1 - B.z0 + 195), r = r0 + rnd() * (r1 - r0); if (Math.hypot(x - c.hub.x, z - c.hub.z) < c.hub.r * .8 + r || !far(x, z, r + 4)) continue; const near = !far(x, z, r + 22); if (!near && rnd() < .5) continue; put(x, z, r, near, ++n); } }
function clouds(c, cols, em, high) {
  const { rnd, B, scene } = c, cb = new Builder(); for (let i = 0; i < 230; i++) { const a = rnd() * 6.3, d = Math.sqrt(rnd()) * 480, r = 18 + rnd() * 30; cb.add(G.puff, cols[i % 3], B.cx + Math.cos(a) * d, -36 - rnd() * 9, B.cz + Math.sin(a) * d, { s: [r, r * .45, r] }); }
  for (let i = 0; i < 26; i++) { const x = B.cx - 320 + rnd() * 640, z = B.cz - 340 + rnd() * 680, y = 34 + rnd() * 45, s = 5 + rnd() * 8; for (let q = 0; q < 4; q++) cb.add(G.low, high, x + (q - 1.5) * s, y + (q % 2) * s * .35, z + rnd() * s, { s: [s, s * .62, s] }); }
  scene.add(new THREE.Mesh(cb.build(), toon({ emissive: em, emissiveIntensity: .16 }, 0)));
}
const island = (b, x, y, z, r, top = '#69cf6c', d1 = '#b98a62', d2 = '#94684a') => b.add(G.low, top, x, y, z, { s: [r, r * .2, r] }).add(G.cone, d1, x, y - r * .55, z, { s: [r * .93, r * 1.05, r * .93], r: [Math.PI, 0, 0] }).add(G.cone, d2, x + r * .3, y - r * .5, z - r * .2, { s: [r * .5, r * 1.2, r * .5], r: [Math.PI, 0, 0] });
const tree = (b, x, y, z, s, c1 = '#2fae5e', c2 = '#52cf73') => b.add(G.cyl, '#8a5a34', x, y + s * .7, z, { s: [s * .2, s * 1.6, s * .2] }).add(G.low, c1, x, y + s * 2.2, z, { s: s * 1.15 }).add(G.low, c2, x + s * .3, y + s * 2.9, z + s * .2, { s: s * .75 });
// 道をまたぐ門。ジャンプの近くには置かない
function arches(c, every, put) { const { T, Mx } = c; for (let i = Math.round(every * .6); i < T.N - every * .3; i += every) { const s = i * T.step; if (Math.min(Math.abs(s - T.startS), T.L - Math.abs(s - T.startS)) < 40 || T.jumps.some(j => { let d = s - j.end; if (d < -T.L / 2) d += T.L; return d > -45 && d < j.gap + 45; })) continue; put(Mx(T.x[i], T.y[i], T.z[i], T.ang[i]), T.w[i] / 2 + T.shoulder + 1.6, i / every); } }
function ships(c, make, list) { list.forEach(([col, r, y, sp], i) => { const m = make(col); c.scene.add(m); c.W.anim.push(t => { const a = t / sp + i * 2; m.position.set(c.B.cx + Math.cos(a) * r, y + Math.sin(t * .4 + i) * 2, c.B.cz + Math.sin(a) * r); m.rotation.y = -a; }); }); }

function harbor(c) {
  const { b, rnd, Mx } = c, roofs = ['#ff6b4a', '#2f7df6', '#8a5cf0', '#f6a51d', '#19b58a'];
  const house = (x, y, z, s, col) => { const B = Mx(x, y, z, rnd() * 6, s); b.add(G.box, '#fff6e4', 0, 1.2, 0, { s: [3, 2.6, 2.6], base: B }).add(G.cone, col, 0, 3.3, 0, { s: [2.7, 1.8, 2.5], r: [0, Math.PI / 4, 0], base: B }).add(G.box, '#7a4a2c', 0, .8, 1.32, { s: [.7, 1.5, .1], base: B }).add(G.box, '#7fd6f2', 1, 1.5, 1.32, { s: [.65, .65, .1], base: B }).add(G.box, '#7fd6f2', -1, 1.5, 1.32, { s: [.65, .65, .1], base: B }); };
  scatter(c, 900, 34, 11, 28, (x, z, r, near, n) => {
    const y = -4 + rnd() * 11 - (near ? 2 : 6), top = y + r * .17; island(b, x, y, z, r); for (let q = 0, m = 3 + rnd() * 4; q < m; q++) { const a = rnd() * 6.3, d = r * (.25 + rnd() * .4); rnd() < .55 ? tree(b, x + Math.cos(a) * d, top - .3, z + Math.sin(a) * d, 1.2 + rnd()) : house(x + Math.cos(a) * d, top - .3, z + Math.sin(a) * d, .9 + rnd() * .5, roofs[n % 5]); }
    if (n % 6 === 1) b.add(G.cyl, '#ffffff', x, top + 9, z, { s: [2.1, 18, 2.1] }).add(G.cyl, '#ff6b4a', x, top + 6, z, { s: [2.2, 3, 2.2] }).add(G.cyl, '#ff6b4a', x, top + 13, z, { s: [2.2, 3, 2.2] }).add(G.cyl, '#fff3a0', x, top + 19.4, z, { s: [1.6, 2.6, 1.6] }).add(G.cone, '#ff6b4a', x, top + 22, z, { s: [2.6, 2.6, 2.6] });
    if (n % 6 === 4) b.add(G.box, '#f6a51d', x, top + 8, z, { s: [1.4, 17, 1.4] }).add(G.box, '#f6a51d', x + 5, top + 16, z, { s: [17, 1.3, 1.3] }).add(G.box, '#33405e', x - 3, top + 14.6, z, { s: [2.6, 2.4, 2.4] }).add(G.box, '#5d6c8c', x + 11, top + 12, z, { s: [.16, 7, .16] }).add(G.box, '#2f7df6', x + 11, top + 7.6, z, { s: [4, 2.6, 2.6] });
  });
  clouds(c, ...(c.H.cloud || [['#f3f7ff', '#cfdefc', '#b9cdf7'], '#8fb2ee', '#ffffff']));
  const mat = toon(); ships(c, col => new THREE.Mesh(new Builder().add(G.ball, col, 0, 0, 0, { s: [5, 5, 13] }).add(G.ball, '#ffffff', 0, 0, 0, { s: [5.08, 1.1, 13.05] }).add(G.box, '#8a5a34', 0, -6, 1, { s: [2.6, 1.8, 6] }).add(G.box, '#ffffff', 0, 0, -12, { s: [.4, 8, 4] }).add(G.box, '#ffffff', 0, 0, -12, { s: [8, .4, 4] }).build(), mat), [['#ff6b4a', 120, 50, 62], ['#35b8d8', 210, 64, 120], ['#f6c61d', 90, 40, 230]]);
}

const NEON = ['#26e0ff', '#ff4fc3', '#ffd23f', '#7dff8a', '#a07bff'];
function factory(c) {
  const { b, glow, rnd, Mx, scene, W, hub, B } = c, walls = ['#3b478c', '#4d3f94', '#2f5790', '#5b4a9e'];
  const gearGeo = col => { const g = new Builder().add(G.cyl, col, 0, 0, 0, { s: [5, 1.2, 5], r: [Math.PI / 2, 0, 0] }).add(G.cyl, '#26304f', 0, 0, 0, { s: [1.6, 1.5, 1.6], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 10; i++) { const a = i * .6283; g.add(G.box, col, Math.cos(a) * 5.4, Math.sin(a) * 5.4, 0, { s: [1.7, 1.7, 1.2], r: [0, 0, a] }); } return g.build(); }, gm = toon(), gears = [gearGeo('#ff9d3c'), gearGeo('#4fd0e8')];
  const gear = (x, y, z, ry, s, i) => { const m = new THREE.Mesh(gears[i % 2], gm), h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = ry; h.scale.setScalar(s); h.add(m); scene.add(h); W.anim.push(t => { m.rotation.z = t * (i % 2 ? .7 : -.5); }); };
  // 工場の棟：窓の帯が光る
  scatter(c, 1100, 46, 7, 17, (x, z, r, near, n) => {
    const top = (near ? 2 : 8) + rnd() * (near ? 15 : 34), h = top + 36, ry = Math.floor(rnd() * 4) * .4, M = Mx(x, top, z, ry), col = pick(walls, n), g = pick(NEON, n * 7);
    b.add(G.box, col, 0, -h / 2, 0, { s: [r * 1.3, h, r * 1.3], base: M }).add(G.box, '#26304f', 0, .3, 0, { s: [r * 1.4, .9, r * 1.4], base: M });
    for (let q = 0, m = 2 + rnd() * 3; q < m; q++) glow.add(G.box, q % 2 ? '#ffe9a8' : g, 0, -3 - q * 4.6, 0, { s: [r * 1.32, q % 2 ? 1.1 : .45, r * 1.32], base: M });
    if (n % 4 === 0) for (const o of [-.35, .3]) { b.add(G.cyl, '#8a97c4', r * o, 6, 0, { s: [r * .15, 12, r * .15], base: M }); glow.add(G.cyl, '#ff4fc3', r * o, 10.6, 0, { s: [r * .165, .8, r * .165], base: M }); b.add(G.puff, '#8f86c8', r * o + 1, 14.5, 0, { s: r * .28, base: M }).add(G.puff, '#a79ddb', r * o + 3, 18, .5, { s: r * .4, base: M }); }
    if (n % 4 === 1) { b.add(G.ball, '#6fd3d8', 0, r * .45, 0, { s: r * .5, base: M }); glow.add(G.ring, '#26e0ff', 0, r * .45, 0, { s: r * .53, r: [Math.PI / 2, 0, 0], base: M }); }
    if (n % 4 === 2) gear(x, top + 5.5, z, ry + (rnd() < .5 ? 0 : 1.57), .7 + r * .03, n >> 2);
    if (n % 4 === 3) { glow.add(G.ring, g, 0, 6, 0, { s: 3.6, base: M }).add(G.star, '#ffd23f', 0, 6, 0, { s: 3.4, base: M }); b.add(G.box, '#26304f', 0, 1.4, 0, { s: [.7, 3, .7], base: M }); }
  });
  // まん中の発電塔
  { const r = Math.min(24, hub.r * .8), M = Mx(hub.x, -36, hub.z); b.add(G.cyl, '#4d3f94', 0, 28, 0, { s: [r * .62, 60, r * .62], base: M }).add(G.cyl, '#3b478c', 0, 10, 0, { s: [r, 22, r], base: M }).add(G.ball, '#7f8fd8', 0, 62, 0, { s: r * .7, base: M }); for (let i = 0; i < 5; i++) glow.add(G.cyl, NEON[i % 2], 0, 26 + i * 7, 0, { s: [r * .65, 1.1, r * .65], base: M }); const o = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: '#26e0ff' })), p = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: '#ff4fc3' })); for (const [m, k] of [[o, 1], [p, 1.25]]) { m.position.set(hub.x, 26, hub.z); m.scale.setScalar(r * k); scene.add(m); } W.anim.push(t => { o.rotation.set(1.2, t * .7, 0); p.rotation.set(1.8, -t * .5, 0); }); }
  arches(c, 58, (M, w, i) => { const g = NEON[Math.round(i) % 2]; for (const s of [1, -1]) { b.add(G.box, '#5b67ad', s * w, 3, 0, { s: [1.5, 15, 1.5], base: M }); glow.add(G.box, g, s * (w - .85), 4, 0, { s: [.25, 9, .5], base: M }); } b.add(G.box, '#5b67ad', 0, 10.2, 0, { s: [w * 2 + 1.5, 1.5, 1.7], base: M }); glow.add(G.box, g, 0, 9.3, 0, { s: [w * 2 - 2, .3, .6], base: M }); });
  // 地面：光る格子
  { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); const [g1, g2] = c.H.grid || ['#1a1b4a', '#5a46c8']; g.fillStyle = g1; g.fillRect(0, 0, 128, 128); g.strokeStyle = g2; g.lineWidth = 5; g.strokeRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t })); m.position.set(B.cx, -35, B.cz); scene.add(m); }
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true }); ships(c, col => new THREE.Mesh(new Builder().add(G.box, '#4a5796', 0, 0, 0, { s: [5, 2, 8] }).add(G.box, '#6d7cc4', 0, 1.4, 1, { s: [3.4, 1.2, 4] }).add(G.box, col, 0, -1.2, 0, { s: [4, .4, 7] }).add(G.ball, '#fff3a0', 0, 0, 4.2, { s: [1.6, .5, .4] }).build(), mat), [['#26e0ff', 90, 34, 30], ['#ff4fc3', 150, 44, 48], ['#ffd23f', 190, 38, -40], ['#7dff8a', 120, 52, -60]]);
}

function castle(c) {
  const { T, b, glow, rnd, Mx, hub } = c, roof = ['#4f6bff', '#ff7fb8', '#8a5cf0', '#2fb8c8'];
  const tower = (M, x, z, r, h, col) => { b.add(G.cyl, '#e9e2ff', x, h / 2, z, { s: [r, h, r], base: M }).add(G.cyl, '#c9bdf2', x, h, z, { s: [r * 1.22, r * .5, r * 1.22], base: M }).add(G.cone, col, x, h + r * 1.65, z, { s: [r * 1.35, r * 3, r * 1.35], base: M }).add(G.ball, '#ffd23f', x, h + r * 3.25, z, { s: r * .22, base: M }); for (let q = 0; q < 3; q++) for (const a of [0, 1.57, 3.14, 4.71]) glow.add(G.box, '#ffe08a', x + Math.sin(a) * r, h * (.35 + q * .22), z + Math.cos(a) * r, { s: [a % 3 < .2 ? r * .34 : .3, r * .6, a % 3 < .2 ? .3 : r * .34], base: M }); };
  const wall = (M, x, z, w, h, ry) => { b.add(G.box, '#d8cff7', x, h / 2, z, { s: [w, h, 1.6], r: [0, ry, 0], base: M }); const n = Math.max(2, Math.round(w / 2.4)); for (let i = 0; i < n; i += 1) b.add(G.box, '#e9e2ff', x + Math.cos(ry) * (i + .5 - n / 2) * w / n, h + .5, z - Math.sin(ry) * (i + .5 - n / 2) * w / n, { s: [w / n * .55, 1, 1.7], r: [0, ry, 0], base: M }); };
  const crystal = (x, y, z, s, col) => { glow.add(G.cone, col, x, y + s * 1.5, z, { s: [s * .5, s * 2.4, s * .5] }).add(G.cone, '#ffffff', x + s * .62, y + s * .8, z + s * .2, { s: [s * .28, s * 1.4, s * .28], r: [0, 0, -.35] }); };
  // まん中の大きな城
  { const k = Math.min(1.15, hub.r / 34), M = Mx(hub.x, 3, hub.z, .4, k); island(b, hub.x, 1, hub.z, 33 * k, '#7a6fd0', '#6a5aa8', '#54478c'); for (const [x, z] of [[17, 17], [-17, 17], [17, -17], [-17, -17]]) tower(M, x, z, 3.4, 17, roof[0]); for (const [x, z, r] of [[0, 17, 0], [0, -17, 0], [17, 0, 1.5708], [-17, 0, 1.5708]]) wall(M, x, z, 28, 10, r); b.add(G.box, '#f4efff', 0, 12, 0, { s: [18, 24, 18], base: M }); for (const [x, z] of [[9, 9], [-9, 9], [9, -9], [-9, -9]]) tower(M, x, z, 2.8, 30, roof[1]); tower(M, 0, 0, 5, 44, roof[2]); glow.add(G.star, '#ffd23f', 0, 63, 0, { s: 5, base: M }).add(G.star, '#ffd23f', 0, 63, 0, { s: 5, r: [0, 1.57, 0], base: M }); }
  scatter(c, 900, 34, 10, 23, (x, z, r, near, n) => {
    const y = -5 + rnd() * 11 - (near ? 2 : 5), top = y + r * .17, M = Mx(x, top - .5, z, rnd() * 6); island(b, x, y, z, r, pick(['#7a6fd0', '#8f7fe0', '#6a7fd8'], n), '#6a5aa8', '#54478c');
    if (n % 3 === 0) { tower(M, 0, 0, r * .16, r * .9, pick(roof, n / 3)); tower(M, r * .4, r * .1, r * .11, r * .6, pick(roof, n / 3)); wall(M, r * .2, .5, r * .4, r * .32, -.2); }
    for (let q = 0; q < 4; q++) { const a = rnd() * 6.3, d = r * (.45 + rnd() * .3), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; q % 2 ? tree(b, px, top - .5, pz, 1.1 + rnd(), '#a86fd8', '#f0a6e0') : crystal(px, top - .6, pz, 1.4 + rnd() * 1.4, pick(['#7fe9ff', '#ff9be0', '#c7a4ff'], q + n)); }
  });
  // 道ぞいの星の明かり
  for (let i = 6; i < T.N; i += 13) if (!T.gap[i] && !T.gap[T.I(i + 2)]) for (const k of [-1, 1]) { const h = T.w[i] / 2 + T.shoulder + .5, M = Mx(T.x[i] - T.tz[i] * h * k, T.y[i], T.z[i] + T.tx[i] * h * k, T.ang[i]); b.add(G.cyl, '#8f86c8', 0, 1.8, 0, { s: [.12, 3.4, .12], base: M }); glow.add(G.star, '#ffe27a', 0, 4, 0, { s: .95, base: M }); }
  arches(c, 88, (M, w, i) => { const col = pick(roof, Math.round(i)); for (const s of [1, -1]) { b.add(G.cyl, '#e9e2ff', s * w, 4, 0, { s: [1.3, 16, 1.3], base: M }).add(G.cone, col, s * w, 14, 0, { s: [1.9, 4.4, 1.9], base: M }).add(G.box, col, s * (w - 2.6), 7.4, 0, { s: [2, 3.6, .2], base: M }); } b.add(G.box, '#d8cff7', 0, 10.2, 0, { s: [w * 2, 1.9, 1.6], base: M }); glow.add(G.star, '#ffd23f', 0, 10.3, -1, { s: 1.6, base: M }); });
  clouds(c, ...(c.H.cloud || [['#8d86dc', '#7a74cf', '#a59ae8'], '#6f6ae0', '#8f8ae0']));
  const sm = new THREE.MeshBasicMaterial({ color: '#fff3b0' }); ships(c, () => { const m = new THREE.Mesh(G.star, sm); m.scale.setScalar(6); return m; }, [[0, 130, 60, 26], [0, 190, 74, 40], [0, 90, 52, -34]]);
}

export const THEMES = {
  'sky-harbor': { fog: ['#bfe6ff', 190, 620], hemi: ['#cfe4ff', '#7f86d8', 1.5], sun: ['#fff2d6', 2.5], sky: { top: [.10, .36, .86], mid: [.52, .79, 1], low: [.86, .95, 1], disc: [1, .96, .78], size: .985, halo: [.25, .2, .1], stars: 0 },
    road: { deck: '#c98f55', line: '#a97040', a: '#6f7fa6', b: '#7888b0', curb: ['#ffffff', '#ff6b4a'], mid: '#e9f3ff' }, side: ['#e9eefb', '#5868b8'], rail: ['#ffffff', '#35b8d8', '#ffffff'], gate: ['#ffffff', '#ffd23f', '#ff6b4a', '#2f63d8'], leg: '#8fa0d8', build: harbor },
  'neon-factory': { fog: ['#4a3a94', 120, 520], hemi: ['#b9c4ff', '#8a4fc0', 1.55], sun: ['#ffd9f2', 1.9], sky: { top: [.05, .05, .24], mid: [.36, .16, .58], low: [.95, .38, .62], disc: [1, .8, .75], size: .994, halo: [.2, .06, .15], stars: .8 },
    road: { deck: '#3a4170', line: '#ffc93c', a: '#4b5490', b: '#535d9c', curb: ['#26e0ff', '#ff4fc3'], mid: '#ffe27a' }, side: ['#7d8ad0', '#3a2f7a'], rail: ['#6d7cc4', '#26e0ff', '#ff4fc3'], railGlow: true, gate: ['#6d7cc4', '#26e0ff', '#ff4fc3', '#3b2f8a'], leg: '#4a4f90', build: factory },
  'starlight-castle': { fog: ['#5a5cc0', 150, 560], hemi: ['#ccd2ff', '#7a66d0', 1.5], sun: ['#e6e8ff', 2.1], sky: { top: [.03, .04, .26], mid: [.19, .19, .62], low: [.66, .50, .92], disc: [1, .98, .86], size: .965, halo: [.16, .16, .22], stars: 1 },
    road: { deck: '#c25a8e', line: '#ffd77a', a: '#8f8cc8', b: '#9a97d2', curb: ['#fff6d8', '#e8b83c'], mid: '#fff6d8' }, side: ['#f0eaff', '#6d5fc0'], rail: ['#f0eaff', '#e8c24a', '#f0eaff'], gate: ['#f0eaff', '#ffd23f', '#8a5cf0', '#4f4bc0'], leg: '#8f86d8', build: castle },
};

// 時間帯。元の配色（コースの標準）と違う所だけを書く。sky の色は 0〜1 の線形値
export const TIMES = {
  'sky-harbor': { day: {},
    dusk: { fog: ['#ffc7a6', 180, 610], hemi: ['#ffe2d2', '#8a74cc', 1.5], sun: ['#ffd2a4', 2.4], sky: { top: [.20, .24, .62], mid: [.93, .50, .36], low: [1, .74, .46], disc: [1, .9, .62], size: .975, halo: [.32, .16, .06], stars: .15 }, cloud: [['#ffe0d0', '#f6b9b4', '#d9a0cc'], '#d98a90', '#ffd9c4'] },
    night: { fog: ['#4a5cae', 160, 570], hemi: ['#ccd8ff', '#6a6cc8', 1.5], sun: ['#e4ebff', 2.1], sky: { top: [.02, .04, .22], mid: [.09, .15, .48], low: [.30, .40, .80], disc: [1, .98, .86], size: .975, halo: [.14, .16, .24], stars: 1 }, cloud: [['#8fa0e0', '#7a8bd4', '#6a78c4'], '#5a6cc8', '#8f9fe0'] } },
  'neon-factory': { dusk: {},
    day: { fog: ['#bcd6f6', 170, 600], hemi: ['#dbe6ff', '#8f86d8', 1.5], sun: ['#fff2d6', 2.3], sky: { top: [.12, .34, .82], mid: [.50, .74, 1], low: [.84, .90, 1], disc: [1, .96, .78], size: .985, halo: [.22, .18, .1], stars: 0 }, grid: ['#8596d6', '#b9c6f6'] },
    night: { fog: ['#30307e', 125, 510], hemi: ['#bcc8ff', '#7f58c4', 1.55], sun: ['#dfe4ff', 1.9], sky: { top: [.01, .02, .12], mid: [.07, .06, .32], low: [.30, .15, .58], disc: [1, .98, .86], size: .985, halo: [.1, .1, .2], stars: 1 } } },
  'starlight-castle': { night: {},
    day: { fog: ['#cdd6ff', 180, 610], hemi: ['#dfe4ff', '#9688dc', 1.5], sun: ['#fff2d6', 2.3], sky: { top: [.16, .32, .84], mid: [.56, .70, 1], low: [.88, .88, 1], disc: [1, .96, .78], size: .985, halo: [.22, .18, .1], stars: 0 }, cloud: [['#f3f0ff', '#dcd6fb', '#c8c2f4'], '#a79cf0', '#ffffff'] },
    dusk: { fog: ['#e3a4c8', 165, 580], hemi: ['#ffdeee', '#8a6cd0', 1.5], sun: ['#ffd8b8', 2.25], sky: { top: [.16, .12, .50], mid: [.78, .32, .48], low: [1, .62, .50], disc: [1, .9, .7], size: .97, halo: [.28, .12, .12], stars: .35 }, cloud: [['#f3b8d6', '#d79fdc', '#bb90e2'], '#b070b8', '#f6c4dc'] } },
};
