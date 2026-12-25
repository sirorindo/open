// 火花・炎・着地の輪、画面の集中線
import * as THREE from '../lib/three.module.js';
export class Particles {
  constructor(max) {
    this.max = max; this.cap = max; this.n = 0; this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max); this.l = new Float32Array(max); this.L = new Float32Array(max); this.g = new Float32Array(max);
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } },
      vertexShader: 'attribute vec4 col; attribute float size; varying vec4 vc; uniform float h; void main(){ vc = col; vec4 p = modelViewMatrix * vec4(position,1.); float n = smoothstep(2.5, 6., -p.z); vc.a *= n; gl_PointSize = size * h / max(.1,-p.z) * (.35 + .65 * col.a); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec4 vc; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; vec3 c = mix(vec3(1.), vc.rgb, smoothstep(.12,.34,d)); gl_FragColor = vec4(c, vc.a); }' });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.C = new THREE.Color(); this.cache = {};
  }
  add(x, y, z, vx, vy, vz, color, size, life, grav = 0) {
    if (this.n >= this.cap) return; const i = this.n++, c = this.cache[color] ||= new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace);
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([c.r, c.g, c.b, 1], i * 4); this.s[i] = size; this.l[i] = this.L[i] = life; this.g[i] = grav;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.l[i] -= dt;
      if (this.l[i] <= 0) { const e = --this.n; if (e !== i) { for (const [a, k] of [[this.p, 3], [this.v, 3], [this.c, 4], [this.s, 1], [this.l, 1], [this.L, 1], [this.g, 1]]) a.copyWithin(i * k, e * k, e * k + k); } i--; continue; }
      this.v[i * 3 + 1] -= this.g[i] * dt; for (let k = 0; k < 3; k++) this.p[i * 3 + k] += this.v[i * 3 + k] * dt; this.c[i * 4 + 3] = Math.min(1, this.l[i] / this.L[i] * 1.6);
    }
    this.geo.setDrawRange(0, this.n); for (const k of ['position', 'col', 'size']) this.geo.attributes[k].needsUpdate = true;
  }
}
export function speedLines(cv, amount, t) {
  if (amount <= .02) { if (!cv.hidden) cv.hidden = true; return; } cv.hidden = false;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  let s = Math.floor(t * 24) * 97 + 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.translate(W / 2, H * .46); g.fillStyle = `rgba(255,255,255,${.5 * amount})`; const R = Math.hypot(W, H) / 2;
  for (let i = 0; i < 34; i++) { const a = r() * 6.283, i0 = R * (.62 + r() * .3), w = .006 + r() * .012; g.beginPath(); g.moveTo(Math.cos(a) * i0, Math.sin(a) * i0); g.lineTo(Math.cos(a - w) * R * 1.1, Math.sin(a - w) * R * 1.1); g.lineTo(Math.cos(a + w) * R * 1.1, Math.sin(a + w) * R * 1.1); g.fill(); }
}
