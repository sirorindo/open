// アイテムの見た目：カプセル（箱）、弾、罠、盾、衝撃波。形は使い回して、描く回数を増やさない
import * as THREE from '../lib/three.module.js';
import { toon, outlineMat, Builder, G } from './toon.js';
const half = (a, b) => new THREE.SphereGeometry(1.25, 20, 8, 0, 6.2832, a, b), lerp = (a, b, f) => a + (b - a) * f;
const RAINBOW = ['#ff6b4a', '#ffd23f', '#7fe07a', '#3fc4ff', '#b56bff'];
export class ItemFx {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g); const mat = this.mat = toon(), out = outlineMat(.05); this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    const n = 24, core = new Builder().add(half(Math.PI / 2, Math.PI / 2), '#ff6b9a').add(G.ring, '#ffffff', 0, 0, 0, { s: [1.25, 1.25, 1], r: [Math.PI / 2, 0, 0] }).add(G.cyl, '#ffe3ee', 0, -.02, 0, { s: [1.22, .04, 1.22] }).add(G.star, '#ffd23f', 0, .42, 0, { s: [.56, .56, 1.05] }).build();
    const inst = (geo, m) => { const o = new THREE.InstancedMesh(geo, m, n); o.frustumCulled = false; o.count = 0; this.g.add(o); return o; };
    this.boxes = [inst(core, mat), inst(core, out), inst(half(0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: .5, depthWrite: false }))];
    const pair = geo => { const o = new THREE.Group(); o.add(new THREE.Mesh(geo, mat), new THREE.Mesh(geo, out)); o.visible = false; this.g.add(o); return o; }, pool = (k, f) => Array.from({ length: k }, f);
    const bomb = new Builder().add(G.ball, '#3fc4ff', 0, 0, 0, { s: .85 }).add(G.ring, '#ffffff', 0, 0, 0, { s: [1.15, 1.15, 1] }).build();
    const rocket = new Builder().add(G.cap, '#ff5a4f', 0, 0, 0, { s: [.42, .7, .42], r: [Math.PI / 2, 0, 0] }).add(G.cone, '#ffffff', 0, 0, 1.15, { s: [.4, .7, .4], r: [Math.PI / 2, 0, 0] }).add(G.box, '#ffd23f', .5, 0, -.6, { s: [.5, .1, .5] }).add(G.box, '#ffd23f', -.5, 0, -.6, { s: [.5, .1, .5] }).add(G.box, '#ffd23f', 0, .5, -.6, { s: [.1, .5, .5] }).build();
    const slime = new Builder().add(G.ball, '#ffe24a', 0, .1, 0, { s: [1.5, .28, 1.5] }).add(G.ball, '#ffe24a', 0, .45, 0, { s: [.95, .75, .95] }); for (const x of [.34, -.34]) for (const [z, f] of [[-.82, -1], [.82, 1]]) slime.add(G.ball, '#1b2450', x, .62, z * .95, { s: [.13, .18, .08] });
    this.pools = { bomb: pool(8, () => pair(bomb)), rocket: pool(8, () => pair(rocket)), slime: pool(20, () => pair(slime.build())) };
    this.shields = pool(8, () => { const m = new THREE.Mesh(G.ball, new THREE.MeshBasicMaterial({ color: '#8dffb0', transparent: true, opacity: .3, depthWrite: false })); m.visible = false; this.g.add(m); return m; });
    this.waves = pool(4, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .07, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c89bff', transparent: true, depthWrite: false })); m.visible = false; m.t = 1; this.g.add(m); return m; });
  }
  wave(k) { const m = this.waves.find(m => m.t >= 1) || this.waves[0]; m.t = 0; m.k = k; }
  update(race, al, dt, clock, parts, karts, colorful = true) {
    const w = race.items; this.g.visible = !!w; if (!w) return;
    // カプセル
    let c = 0; for (const b of w.boxes) { const s = b.wait > .4 ? 0 : 1 - b.wait / .4 * (b.wait > 0 ? 1 : 0); if (s <= 0 || c >= 24) continue; this.M.compose(this.v.set(b.x, b.y + .15 + Math.sin(clock * 2.4 + b.x) * .18, b.z), this.q.setFromEuler(this.e.set(0, clock * 1.6 + b.z, .16)), this.s.setScalar(s)); for (const m of this.boxes) m.setMatrixAt(c, this.M); c++; }
    for (const m of this.boxes) { m.count = c; m.instanceMatrix.needsUpdate = true; }
    // 弾と罠
    const n = { bomb: 0, rocket: 0, slime: 0 };
    for (const s of w.shots) { const o = this.pools[s.type][n[s.type]++]; if (!o) continue; o.visible = true; o.position.set(lerp(s.px ?? s.x, s.x, al), lerp(s.py ?? s.y, s.y, al), lerp(s.pz ?? s.z, s.z, al)); s.type === 'rocket' ? o.rotation.set(0, s.dir, clock * 5, 'YXZ') : o.rotation.set(clock * 9, clock * 7, 0); if (Math.random() < dt * 60) parts.add(o.position.x, o.position.y, o.position.z, Math.random() - .5, Math.random(), Math.random() - .5, s.type === 'bomb' ? '#3fc4ff' : '#ff9a2e', .6, .3); }
    for (const t of w.traps) { const o = this.pools.slime[n.slime++]; if (!o) continue; o.visible = true; const a = Math.min(1, (t.age || 0) * 5), b = Math.sin(clock * 5 + t.id) * .06; o.position.set(t.x, t.y + .05, t.z); o.scale.set(a * (1 - b), a * (1 + b), a * (1 - b)); }
    for (const k in n) for (let i = n[k]; i < this.pools[k].length; i++) this.pools[k][i].visible = false;
    // 盾・無敵・衝撃波
    race.karts.forEach((k, i) => { const m = this.shields[i], p = karts(k).position, safe = k.inv > 0 && !(k.spin > 0), strong = k.shield > 0 || k.star > 0, on = (strong || safe) && !(k.respawn > 0), left = strong ? Math.max(k.shield, k.star) : k.inv; m.visible = on; if (!on) return; m.position.set(p.x, p.y + 1.15, p.z); m.scale.setScalar(2.15 + Math.sin(clock * 9) * .06); m.material.opacity = (k === race.player ? .17 : .32) * (strong ? 1 : .7) * Math.min(1, left / 1.2 + .15); if (k.star > 0 && colorful) m.material.color.setHSL(clock * .3 % 1, .8, .65); else m.material.color.set(k.star > 0 ? '#ffd23f' : k.shield > 0 ? '#8dffb0' : '#ffffff'); // 速い点滅はさせない
      if (k.star > 0 && Math.random() < dt * 60) parts.add(p.x + Math.random() * 3 - 1.5, p.y + Math.random() * 2.4, p.z + Math.random() * 3 - 1.5, 0, 2, 0, RAINBOW[Math.random() * 5 | 0], .5, .5); });
    for (const m of this.waves) { if (m.t >= 1) { m.visible = false; continue; } m.t += dt * 2.4; const p = karts(m.k).position; m.visible = true; m.position.set(p.x, p.y + .7, p.z); const r = 1 + 12 * Math.min(1, m.t); m.scale.set(r, 5, r); m.material.opacity = Math.max(0, 1 - m.t); }
  }
}
