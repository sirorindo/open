// エフェクト：火花・曳光弾・光の粒は「すじ粒」1つの仕組みで（描画1回）。部品の飛び散りは InstancedMesh で（描画1回）。
import * as THREE from 'three';

const MAX_P = 1600;

const VERT = /* glsl */`
attribute vec3 iPos;
attribute vec3 iVel;
attribute vec4 iCol;   // rgb とあかるさ（a）
attribute vec2 iSize;  // 幅, すじの長さ（秒）
varying vec2 vUv;
varying vec4 vCol;
void main() {
  vec4 head = modelViewMatrix * vec4(iPos, 1.0);
  vec4 tail = modelViewMatrix * vec4(iPos - iVel * iSize.y, 1.0);
  vec2 d = head.xy - tail.xy;
  float len = length(d);
  vec2 ax = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 pp = vec2(-ax.y, ax.x);
  float w = iSize.x;
  float f = position.x * 0.5 + 0.5;
  vec3 c = mix(tail.xyz, head.xyz, f);
  c.xy += ax * position.x * w * 0.5 + pp * position.y * w * 0.5;
  vUv = vec2(position.x, position.y);
  vCol = iCol;
  gl_Position = projectionMatrix * vec4(c, 1.0);
}`;
const FRAG = /* glsl */`
varying vec2 vUv;
varying vec4 vCol;
void main() {
  float a = (1.0 - vUv.y * vUv.y) * (1.0 - vUv.x * vUv.x * 0.6);
  a = a * a;
  gl_FragColor = vec4(vCol.rgb * vCol.a * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class FX {
  constructor(scene, world) {
    this.world = world;
    // ---- すじ粒 ----
    const base = new THREE.PlaneGeometry(2, 2);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX_P * 3), 3);
    this.aVel = new THREE.InstancedBufferAttribute(new Float32Array(MAX_P * 3), 3);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(MAX_P * 4), 4);
    this.aSize = new THREE.InstancedBufferAttribute(new Float32Array(MAX_P * 2), 2);
    for (const a of [this.aPos, this.aVel, this.aCol, this.aSize]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iVel', this.aVel);
    g.setAttribute('iCol', this.aCol); g.setAttribute('iSize', this.aSize);
    g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Mesh(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
    this.geo = g;
    // CPU 側の粒
    this.p = [];
    for (let i = 0; i < MAX_P; i++) this.p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, i: 1, w: 0.05, st: 0, life: 0, max: 1, grav: 0, drag: 0, kind: 0, fade: 1, bounce: 0 });
    this.n = 0;

    // ---- 部品（デブリ） ----
    const MAX_D = 360;
    const dg = new THREE.BoxGeometry(1, 1, 1);
    const dm = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.5 });
    this.debris = new THREE.InstancedMesh(dg, dm, MAX_D);
    this.debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debris.frustumCulled = false;
    this.debris.castShadow = false;
    const c = new THREE.Color(1, 1, 1);
    for (let i = 0; i < MAX_D; i++) this.debris.setColorAt(i, c);
    this.debris.count = 0;
    scene.add(this.debris);
    this.d = [];
    this.dMax = MAX_D;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._v = new THREE.Vector3(); this._ax = new THREE.Vector3();
  }

  // 粒を1つ出す
  emit(o) {
    if (this.n >= MAX_P) return null;
    const p = this.p[this.n++];
    p.x = o.x; p.y = o.y; p.z = o.z;
    p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.r = o.r ?? 1; p.g = o.g ?? 1; p.b = o.b ?? 1; p.i = o.i ?? 1;
    p.w = o.w ?? 0.05; p.st = o.st ?? 0; p.life = 0; p.max = o.life ?? 0.5;
    p.grav = o.grav ?? 0; p.drag = o.drag ?? 0; p.kind = o.kind || 0; p.fade = o.fade ?? 1; p.bounce = o.bounce || 0;
    p.shrink = o.shrink ?? 0;
    return p;
  }

  // 着弾の火花（n：法線）
  sparks(pos, n, count = 10, hot = true) {
    for (let k = 0; k < count; k++) {
      const s = 3 + Math.random() * 9;
      let vx = n.x + (Math.random() - 0.5) * 1.6, vy = n.y + (Math.random() - 0.2) * 1.4, vz = n.z + (Math.random() - 0.5) * 1.6;
      const l = Math.hypot(vx, vy, vz) || 1;
      vx = (vx / l) * s; vy = (vy / l) * s; vz = (vz / l) * s;
      this.emit({
        x: pos.x, y: pos.y, z: pos.z, vx, vy, vz,
        r: hot ? 1.0 : 0.6, g: hot ? 0.62 : 0.9, b: hot ? 0.25 : 1.0, i: 3.2,
        w: 0.03 + Math.random() * 0.025, st: 0.028, life: 0.18 + Math.random() * 0.3, grav: 14, drag: 2.5, bounce: 0.35,
      });
    }
    // 当たったところの光
    this.emit({ x: pos.x + n.x * 0.05, y: pos.y + n.y * 0.05, z: pos.z + n.z * 0.05, r: 1, g: 0.75, b: 0.45, i: 2.2, w: 0.34, life: 0.07 });
    // けむり（あわい）
    this.emit({ x: pos.x + n.x * 0.1, y: pos.y + n.y * 0.1, z: pos.z + n.z * 0.1, vx: n.x * 0.6, vy: 0.6 + n.y * 0.4, vz: n.z * 0.6, r: 0.5, g: 0.5, b: 0.5, i: 0.16, w: 0.45, life: 0.55, drag: 1.5, kind: 1 });
  }

  // 曳光弾：from から to まで飛ぶ
  tracer(from, to, speed = 320) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1.5) return;
    const k = speed / len;
    // 少し先から出す（銃口の光と重ならないように）
    const f0 = Math.min(0.9, 0.6 / len);
    this.emit({
      x: from.x + dx * f0, y: from.y + dy * f0, z: from.z + dz * f0, vx: dx * k, vy: dy * k, vz: dz * k,
      r: 1.0, g: 0.78, b: 0.42, i: 4.0, w: 0.065, st: Math.min(0.016, len / speed * 0.9), life: (len * (1 - f0)) / speed, fade: 0,
    });
  }

  // ビーム：銃口から先まで 1本の太い光が のこって消える
  beam(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz) || 1;
    const v = { vx: dx / len, vy: dy / len, vz: dz / len }, at = { x: to.x, y: to.y, z: to.z, st: len * 0.985 };
    this.emit({ ...at, ...v, r: 0.2, g: 0.6, b: 1, i: 2.2, w: 0.3, life: 0.26 });
    this.emit({ ...at, ...v, r: 0.8, g: 1, b: 1, i: 4, w: 0.1, life: 0.16 });
    for (let k = 1; k < 9; k++) { const f = (k * 3) / len; if (f > 1) break; this.emit({ x: from.x + dx * f, y: from.y + dy * f, z: from.z + dz * f, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 1.6, vz: (Math.random() - 0.5) * 2, r: 0.4, g: 0.9, b: 1, i: 2.4, w: 0.08, st: 0.05, life: 0.4, drag: 2, shrink: 1 }); }
  }

  // 光の粒（ふわっと上がって消える）
  glow(pos, color, count = 6, spread = 0.4) {
    for (let k = 0; k < count; k++) {
      this.emit({
        x: pos.x + (Math.random() - 0.5) * spread, y: pos.y + (Math.random() - 0.5) * spread, z: pos.z + (Math.random() - 0.5) * spread,
        vx: (Math.random() - 0.5) * 0.8, vy: 0.8 + Math.random() * 1.4, vz: (Math.random() - 0.5) * 0.8,
        r: color.r, g: color.g, b: color.b, i: 2.4, w: 0.09 + Math.random() * 0.08, st: 0.06, life: 0.6 + Math.random() * 0.6, drag: 1.2, shrink: 1,
      });
    }
  }

  flash(pos, color, size = 2.2, life = 0.14) {
    this.emit({ x: pos.x, y: pos.y, z: pos.z, r: color.r, g: color.g, b: color.b, i: 3.5, w: size, life });
  }

  // 部品を飛ばす。colors：THREE.Color の配列
  burst(pos, colors, count = 12, power = 6, scale = 0.16) {
    for (let k = 0; k < count; k++) {
      if (this.d.length >= this.dMax) break;
      const a = Math.random() * Math.PI * 2, up = 0.3 + Math.random() * 0.9;
      const s = power * (0.5 + Math.random() * 0.7);
      this.d.push({
        x: pos.x, y: pos.y, z: pos.z,
        vx: Math.cos(a) * s * (1 - up * 0.4), vy: up * s * 0.9 + 1.5, vz: Math.sin(a) * s * (1 - up * 0.4),
        ax: Math.random() - 0.5, ay: Math.random() - 0.5, az: Math.random() - 0.5,
        rot: Math.random() * 6, spin: 8 + Math.random() * 14,
        sx: scale * (0.6 + Math.random()), sy: scale * (0.3 + Math.random() * 0.7), sz: scale * (0.5 + Math.random()),
        col: colors[k % colors.length], life: 0, max: 0.9 + Math.random() * 0.5, grounded: false,
      });
    }
  }

  update(dt) {
    // ---- 部品 ----
    const W = this.world;
    const m = this._m, q = this._q, s = this._s, v = this._v, ax = this._ax;
    let w = 0;
    for (let i = 0; i < this.d.length; i++) {
      const d = this.d[i];
      d.life += dt;
      if (d.life >= d.max) {
        // 光になって消える
        this.glow({ x: d.x, y: d.y, z: d.z }, glowColorOf(d.col), 2, 0.1);
        this.emit({ x: d.x, y: d.y, z: d.z, r: 0.7, g: 0.95, b: 1, i: 3, w: 0.35, life: 0.18 });
        continue;
      }
      if (!d.grounded) {
        d.vy -= 16 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        const gy = W.groundAt(d.x, d.z, d.y + 0.5, 0.02);
        if (d.y < gy + 0.03) {
          d.y = gy + 0.03;
          if (Math.abs(d.vy) < 2) { d.grounded = true; d.vy = 0; d.spin *= 0.2; }
          else { d.vy = -d.vy * 0.35; d.vx *= 0.6; d.vz *= 0.6; d.spin *= 0.6; }
        }
      }
      d.rot += d.spin * dt;
      // 消える前に ちいさく・あかるく
      const end = Math.max(0, (d.life - (d.max - 0.35)) / 0.35);
      const k = 1 - end * end;
      ax.set(d.ax, d.ay, d.az).normalize();
      q.setFromAxisAngle(ax, d.rot);
      s.set(d.sx * k, d.sy * k, d.sz * k);
      v.set(d.x, d.y, d.z);
      m.compose(v, q, s);
      this.debris.setMatrixAt(w, m);
      const glowK = 1 + end * 5;
      this._c = this._c || new THREE.Color();
      this._c.copy(d.col).multiplyScalar(glowK);
      this.debris.setColorAt(w, this._c);
      this.d[w++] = d;
    }
    this.d.length = w;
    this.debris.count = w;
    this.debris.instanceMatrix.needsUpdate = true;
    if (this.debris.instanceColor) this.debris.instanceColor.needsUpdate = true;

    // ---- すじ粒 ----
    const P = this.aPos.array, V = this.aVel.array, Cc = this.aCol.array, S = this.aSize.array;
    let j = 0;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      p.life += dt;
      if (p.life >= p.max) continue;
      if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; p.vz *= f; }
      p.vy -= p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.bounce && p.y < 0.02 && p.vy < 0) {
        const gy = W.groundAt(p.x, p.z, p.y + 0.3, 0.01);
        if (p.y < gy) { p.y = gy + 0.01; p.vy = -p.vy * p.bounce; p.vx *= 0.7; p.vz *= 0.7; }
      }
      const t = p.life / p.max;
      let a = p.fade ? (1 - t) : 1;
      if (p.kind === 1) a = Math.sin(t * Math.PI); // けむり：ふわっと出て消える
      const ww = p.w * (p.shrink ? (1 - t * 0.7) : (p.kind === 1 ? 0.6 + t : 1));
      // 生きている粒を前へ詰める
      if (j !== i) { const tmp = this.p[j]; this.p[j] = p; this.p[i] = tmp; }
      P[j * 3] = p.x; P[j * 3 + 1] = p.y; P[j * 3 + 2] = p.z;
      V[j * 3] = p.vx; V[j * 3 + 1] = p.vy; V[j * 3 + 2] = p.vz;
      Cc[j * 4] = p.r; Cc[j * 4 + 1] = p.g; Cc[j * 4 + 2] = p.b; Cc[j * 4 + 3] = p.i * a;
      S[j * 2] = ww; S[j * 2 + 1] = p.st;
      j++;
    }
    this.n = j;
    this.geo.instanceCount = j;
    for (const at of [this.aPos, this.aVel, this.aCol, this.aSize]) {
      at.clearUpdateRanges();
      if (j > 0) { at.addUpdateRange(0, j * at.itemSize); at.needsUpdate = true; }
    }
  }

  clear() {
    this.n = 0; this.d.length = 0; this.geo.instanceCount = 0; this.debris.count = 0;
  }
}

function glowColorOf(c) {
  // 部品の色から、明るめの光の色へ
  return { r: 0.45 + c.r * 0.5, g: 0.75 + c.g * 0.25, b: 1.0 };
}
