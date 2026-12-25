// どのコースにも共通の景色（空・道・柵・門・矢印板・加速板）。コースごとの色と飾りは scenes.js。
// 動かない物は1つの形にまとめ、描く回数を減らす
import * as THREE from '../lib/three.module.js';
import { toon, outlineMat, Builder, Chunks, G } from './toon.js';
import { THEMES, TIMES } from './scenes.js';
import { phase, beamLat } from './gimmick.js';

function roadTexture(shFrac, o) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), e = shFrac * S, R = S - e;
  g.fillStyle = o.deck; g.fillRect(0, 0, S, S); // 両はしは走ると遅い
  g.fillStyle = o.line; for (let y = 0; y < S; y += 32) { g.fillRect(0, y, e, 5); g.fillRect(R, y, e, 5); }
  g.fillStyle = o.a; g.fillRect(e, 0, R - e, S); g.fillStyle = o.b; g.fillRect(e, 0, R - e, S / 2);
  const cb = 17; for (let i = 0; i < 8; i++) { g.fillStyle = o.curb[1 - i % 2]; g.fillRect(e - 4, i * 64, cb, 64); g.fillRect(R - cb + 4, i * 64, cb, 64); }
  g.fillStyle = o.mid; for (let i = 0; i < 2; i++) g.fillRect(S / 2 - 5, i * 256 + 40, 10, 130);
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function chevronTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#ff9d1e'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff7b0';
  for (let i = -1; i < 3; i++) { const y = i * 64; g.beginPath(); g.moveTo(8, y + 60); g.lineTo(64, y + 14); g.lineTo(120, y + 60); g.lineTo(120, y + 90); g.lineTo(64, y + 44); g.lineTo(8, y + 90); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(64, 14); g.lineTo(108, 62); g.lineTo(80, 62); g.lineTo(80, 112); g.lineTo(48, 112); g.lineTo(48, 62); g.lineTo(20, 62); g.fill(); g.fillRect(0, 0, 7, 128); g.fillRect(121, 0, 7, 128);
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// 仕掛けの見た目：道の上に帯を敷く。速い側＝緑、遅い側＝灰色。W.gim(レースの時刻) を毎コマ呼ぶ
function flowView(scene, T, W) {
  const g = T.gim, n = Math.round(g.len / T.step), i0 = Math.round(g.from / T.step), beam = g.kind === 'beam', fast = new THREE.Color('#25d366'), slow = new THREE.Color('#5a6690');
  const strips = (beam ? [0] : [1, -1]).map(sd => {
    const w0 = beam ? g.wide : 0, pos = new Float32Array((n + 1) * 6), uv = [], ix = []; for (let q = 0; q <= n; q++) { uv.push(0, q * T.step / 7, 1, q * T.step / 7); if (q < n) { const o = q * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const geo = new THREE.BufferGeometry(), at = geo.attributes; geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
    const map = flowTexture(), mat = new THREE.MeshBasicMaterial({ map, color: fast, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), m = new THREE.Mesh(geo, mat); m.frustumCulled = false; scene.add(m);
    const lay = mid => { for (let q = 0; q <= n; q++) { const i = T.I(i0 + q), h = T.w[i] / 2 - .9, L = beam ? mid - w0 : sd > 0 ? .25 : -h, R = beam ? mid + w0 : sd > 0 ? h : -.25; [L, R].forEach((l, e) => { const o = q * 6 + e * 3; pos[o] = T.x[i] - T.tz[i] * l; pos[o + 1] = T.y[i] + .07; pos[o + 2] = T.z[i] + T.tx[i] * l; }); } geo.attributes.position.needsUpdate = true; }; lay(0);
    return { sd, map, mat, lay };
  });
  let was = 0, off = [0, 0]; W.gim = t => { const dt = Math.max(0, Math.min(.1, t - was)); was = t; strips.forEach((s, i) => { const f = beam ? 1 : (s.sd * g.side * phase(g, t) + 1) / 2; off[i] = (off[i] + dt * (.25 + f * 2.2)) % 1; s.map.offset.y = -off[i]; s.mat.color.lerpColors(slow, fast, f); if (beam) s.lay(beamLat(g, t)); }); };
}
export function buildWorld(T, { time = 'auto', gim = false } = {}) {
  const scene = new THREE.Scene(), W = { scene, anim: [] }, H = { ...THEMES[T.def.theme], ...TIMES[T.def.theme][time] }, K = H.sky, v3 = a => `vec3(${a.map(x => x.toFixed(3))})`;
  scene.fog = new THREE.Fog(...H.fog);
  scene.add(new THREE.HemisphereLight(...H.hemi));
  const sun = W.sun = new THREE.DirectionalLight(...H.sun); sun.shadow.camera.left = sun.shadow.camera.bottom = -46; sun.shadow.camera.right = sun.shadow.camera.top = 46; sun.shadow.camera.far = 160; sun.shadow.bias = -.0012; sun.shadow.normalBias = .06; scene.add(sun, sun.target);
  // 空
  const sky = W.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d); float h = n.y;
      vec3 c = mix(${v3(K.mid)}, ${v3(K.top)}, smoothstep(.02,.65,h)); c = mix(c, ${v3(K.low)}, smoothstep(.12,-.12,h));
      vec3 q = n * 90., g = floor(q); float r = fract(sin(dot(g, vec3(12.9898,78.233,37.719))) * 43758.5453); c += ${K.stars.toFixed(2)} * step(.965, r) * smoothstep(.32, .1, length(fract(q) - .5)) * smoothstep(.05, .3, h);
      float s = dot(n, normalize(vec3(-.5,.55,.35))); c = mix(c, ${v3(K.disc)}, smoothstep(${K.size.toFixed(4)},${(K.size + .003).toFixed(4)},s)); c += ${v3(K.halo)}*smoothstep(.8,1.,s);
      gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>
}`,
  })); sky.renderOrder = -10; scene.add(sky);

  // 道
  const shF = T.shoulder / (22 + T.shoulder * 2), pos = [], nor = [], uv = [], ix = [], side = new Builder(), N = T.N, reps = Math.round(T.L / 16);
  const edge = (i, k) => { const h = T.w[i] / 2 + T.shoulder; return [T.x[i] - T.tz[i] * h * k, T.y[i], T.z[i] + T.tx[i] * h * k]; };
  for (let q = 0; q <= N; q++) { const i = q % N; for (const k of [-1, 1]) { pos.push(...edge(i, k)); nor.push(0, 1, 0); uv.push(k * .5 + .5, q / N * reps); } }
  for (let q = 0; q < N; q++) { const a = q, b = (q + 1) % N; if (T.gap[a] || T.gap[b]) continue; const o = q * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rg.setIndex(ix);
  const road = new THREE.Mesh(rg, toon({ vertexColors: false, map: roadTexture(shF, H.road), side: THREE.DoubleSide }, 0)); road.receiveShadow = true; scene.add(road);
  // 道の側面と底（浮かぶ甲板に見せる）
  const sp = [], sn = [], sc = [], si = [], c1 = new THREE.Color(H.side[0]), c2 = new THREE.Color(H.side[1]);
  for (const k of [-1, 1]) for (let q = 0; q < N; q++) {
    const a = q, b = (q + 1) % N; if (T.gap[a] || T.gap[b]) continue; const A = edge(a, k), B = edge(b, k), o = sp.length / 3, nx = -T.tz[a] * k, nz = T.tx[a] * k;
    [[A, 0, a], [B, 0, b], [A, -2.6, a], [B, -2.6, b]].forEach(([p, d, m]) => { const f = d ? .93 : 1; sp.push(T.x[m] + (p[0] - T.x[m]) * f, p[1] + d, T.z[m] + (p[2] - T.z[m]) * f); sn.push(nx, 0, nz); const c = d ? c2 : c1; sc.push(c.r, c.g, c.b); }); si.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); sg.setIndex(si);
  scene.add(new THREE.Mesh(sg, toon({ side: THREE.DoubleSide }, 0)));

  const b = new Chunks(90), glow = new Chunks(90); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const Mx = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);
  // 柵
  for (let i = 0; i < N; i += 3) if (!T.gap[i] && !T.gap[T.I(i + 3)] && !T.gap[T.I(i + 1)] && !T.gap[T.I(i + 2)]) for (const k of [-1, 1]) {
    const A = edge(i, k), B = edge(T.I(i + 3), k), l = Math.hypot(B[0] - A[0], B[2] - A[2]), h = Math.atan2(B[0] - A[0], B[2] - A[2]), p = -Math.atan2(B[1] - A[1], l);
    b.add(G.box, H.rail[0], A[0], A[1] + .5, A[2], { s: [.28, 1.1, .28], r: [0, h, 0] });
    (H.railGlow ? glow : b).add(G.box, H.rail[i % 6 ? 1 : 2], (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + .95, (A[2] + B[2]) / 2, { s: [.22, .26, l + .1], r: [p, h, 0] });
  }
  const far = (x, z, r) => { for (let i = 0; i < N; i += 3) if (Math.hypot(T.x[i] - x, T.z[i] - z) < T.w[i] / 2 + T.shoulder + r) return false; return true; };
  // スタートの門
  { const p = T.at(T.startS), B = Mx(p.x, p.y, p.z, p.h), w = T.w[p.i] / 2 + 3.4; for (const s of [1, -1]) { b.add(G.cyl, H.gate[0], s * w, 5, 0, { s: [.7, 10, .7], base: B }).add(G.ball, H.gate[1], s * w, 10.4, 0, { s: 1.2, base: B }).add(G.cyl, H.gate[2], s * w, 1, 0, { s: [1.1, 2, 1.1], base: B }); } b.add(G.box, H.gate[3], 0, 9, 0, { s: [w * 2, 2.6, .8], base: B }); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) b.add(G.box, (i + j) % 2 ? '#ffffff' : '#1b2450', (i - 7.5) * w / 8, 8.45 + j * 1.1, 0, { s: [w / 8, 1.1, 1], base: B });
    const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'); for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#1b2450'; g.fillRect(i * 8, j * 8, 8, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; const m = new THREE.Mesh(new THREE.PlaneGeometry(T.w[p.i], 3), new THREE.MeshBasicMaterial({ map: t })); m.rotation.set(-Math.PI / 2, 0, p.h, 'YXZ'); m.rotation.set(0, 0, 0); m.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2)); m.applyMatrix4(Mx(p.x, p.y + .05, p.z, p.h)); scene.add(m); }
  // 曲がり角の矢印板（外側に置く）
  for (let i = 0; i < N; i += 5) if (Math.abs(T.curv[i]) > .02) { const out = T.curv[i] > 0 ? 1 : -1, h = T.w[i] / 2 + T.shoulder + 1.1, x = T.x[i] - T.tz[i] * h * out, z = T.z[i] + T.tx[i] * h * out, B = Mx(x, T.y[i], z, T.ang[i] + Math.PI - out * .55);
    b.add(G.box, '#ffd23f', 0, 2.1, 0, { s: [3.2, 1.9, .3], base: B }); const d = -out; for (const o of [-.7, .5]) { b.add(G.box, '#1b2450', o * d - d * .1, 2.45, .18, { s: [.95, .3, .1], r: [0, 0, -d * .7], base: B }).add(G.box, '#1b2450', o * d - d * .1, 1.8, .18, { s: [.95, .3, .1], r: [0, 0, d * .7], base: B }); } b.add(G.cyl, '#8796ad', 0, .5, 0, { s: [.16, 1.4, .16], base: B }); }
  // コースごとの景色。hub＝コースの内側で、道からいちばん離れた場所
  const B = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; for (let i = 0; i < N; i++) { B.x0 = Math.min(B.x0, T.x[i]); B.x1 = Math.max(B.x1, T.x[i]); B.z0 = Math.min(B.z0, T.z[i]); B.z1 = Math.max(B.z1, T.z[i]); } B.cx = (B.x0 + B.x1) / 2; B.cz = (B.z0 + B.z1) / 2;
  const hub = { x: 0, z: 0, r: 0 }; if (T.def.theme !== 'sky-harbor') for (let x = B.x0 + 20; x < B.x1 - 20; x += 6) for (let z = B.z0 + 20; z < B.z1 - 20; z += 6) { let d = 1e9; for (let i = 0; i < N; i += 4) d = Math.min(d, Math.hypot(T.x[i] - x, T.z[i] - z) - T.w[i] / 2 - T.shoulder); d -= Math.hypot(x - B.cx, z - B.cz) * .1; if (d > hub.r) Object.assign(hub, { x, z, r: d }); }
  H.build({ H, T, b, glow, rnd, Mx, far, B, hub, scene, W });
  // 甲板の下の雲まで伸びる支え
  for (let i = 10; i < N; i += 34) if (!T.gap[i]) b.add(G.cyl, H.leg, T.x[i], T.y[i] - 19, T.z[i], { s: [1.5, 34, 1.5] });
  const sm = toon({}, .12), so = outlineMat(.045); W.staticOutline = new THREE.Group(); scene.add(W.staticOutline);
  for (const g of b.build()) { const m = new THREE.Mesh(g, sm); m.castShadow = true; scene.add(m); W.staticOutline.add(new THREE.Mesh(g, so)); }
  { const m = new THREE.MeshBasicMaterial({ vertexColors: true }); for (const g of glow.build()) scene.add(new THREE.Mesh(g, m)); }

  if (gim) flowView(scene, T, W);
  // 加速板
  const ct = chevronTexture(), pm = new THREE.MeshBasicMaterial({ map: ct }); W.anim.push(t => { ct.offset.y = -(t * 1.6 % 1); });
  for (const p of T.pads) { const q = T.at(p.s, p.lat), m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6), pm), sl = Math.atan(T.slope[q.i]); m.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2 - sl)); m.applyMatrix4(Mx(q.x, q.y + .09, q.z, q.h + Math.PI)); scene.add(m); }
  // 風の輪
  W.rings = T.rings.map(r => { const m = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: '#fff28a', transparent: true, opacity: .95 })); m.scale.setScalar(3.6); m.position.set(r.x, r.y, r.z); m.rotation.y = r.h; scene.add(m); W.anim.push(t => { m.rotation.z = t * 1.5; m.scale.setScalar(3.6 + Math.sin(t * 4 + r.id) * .15); }); return m; });
  // コースを替えるときに片づける（使い回す形 G は残す）
  const keep = new Set(Object.values(G)); W.dispose = () => { sun.shadow.map?.dispose(); scene.traverse(o => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); };
  return W;
}
