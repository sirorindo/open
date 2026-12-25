// アニメ調の材質と、部品をまとめて1つの形にする道具
import * as THREE from '../lib/three.module.js';
const ramp = new THREE.DataTexture(new Uint8Array([70, 70, 165, 235, 255]), 5, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;

// リムライト（逆光のふち）つきトゥーン。影の色は環境光の青で寒色に寄せる
export function toon(opt = {}, rim = .45) {
  const m = new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true, ...opt });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
      `float rimv = smoothstep(.62, .8, 1. - saturate(dot(normalize(vViewPosition), normal)));
       outgoingLight += rimv * vec3(.62,.8,1.) * ${rim.toFixed(2)};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'rim' + rim;
  return m;
}
// 太めのふち線：裏返した形を少しふくらませて描く
export function outlineMat(width, color = 0x1b2450) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { w: { value: width }, c: { value: new THREE.Color(color) } },
    vertexShader: `uniform float w; void main(){ vec4 o = vec4(position,1.); vec3 m = normal;
#ifdef USE_INSTANCING
o = instanceMatrix * o; m = mat3(instanceMatrix) * m;
#endif
vec4 p = modelViewMatrix * o; vec3 n = normalize(normalMatrix * m);
      p.xyz += n * w * clamp(-p.z * .06, .6, 3.); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 c; void main(){ gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>
}`,
  });
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), C = new THREE.Color();
// 場所ごとに分けて組み立てる（見えない所を描かないため）
export class Chunks {
  constructor(size) { this.size = size; this.map = new Map(); }
  add(geo, color, x, y, z, opt = {}) { const e = opt.base?.elements, k = Math.floor((e ? e[12] : x) / this.size) + ',' + Math.floor((e ? e[14] : z) / this.size); if (!this.map.has(k)) this.map.set(k, new Builder()); this.map.get(k).add(geo, color, x, y, z, opt); return this; }
  build() { return [...this.map.values()].map(b => b.build()); }
}
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.ix = []; }
  add(geo, color, x = 0, y = 0, z = 0, { s = 1, r = [0, 0, 0], base } = {}) {
    const sc = Array.isArray(s) ? s : [s, s, s]; if (geo === G.ball && Math.max(...sc) < .3) geo = G.tiny;
    M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(...r, 'YXZ')), new THREE.Vector3(...sc)); if (base) M.premultiply(base);
    const g = geo.clone().applyMatrix4(M), o = this.p.length / 3, P = g.attributes.position.array, N = g.attributes.normal.array; C.set(color);
    for (let i = 0; i < P.length; i += 3) { this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); this.c.push(C.r, C.g, C.b); }
    if (g.index) for (const i of g.index.array) this.ix.push(o + i); else for (let i = 0; i < P.length / 3; i++) this.ix.push(o + i);
    g.dispose(); return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.ix); return g;
  }
}
export const G = {
  ball: new THREE.SphereGeometry(1, 20, 14), tiny: new THREE.SphereGeometry(1, 12, 8), puff: new THREE.IcosahedronGeometry(1, 1), low: new THREE.IcosahedronGeometry(1, 2), box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16), cone: new THREE.ConeGeometry(1, 1, 16), ring: new THREE.TorusGeometry(1, .12, 8, 28),
  cap: new THREE.CapsuleGeometry(1, 1, 6, 16),
  star: (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .45 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .33, bevelEnabled: false }); g.translate(0, 0, -.165); return g; })(),
};
