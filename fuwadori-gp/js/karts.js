// オリジナルの乗り手8人と、浮かぶマシン。すべて丸い部品の組み合わせ。前は +z
import * as THREE from '../lib/three.module.js';
import { toon, outlineMat, Builder, G } from './toon.js';
export const RACERS = [
  { name: 'ピコ', kind: 'robot', body: '#ff5a4f', sub: '#ffd23f', skin: '#dfe8f2' },
  { name: 'ミント', kind: 'frog', body: '#19b58a', sub: '#fff3c4', skin: '#7fe07a' },
  { name: 'ソーダ', kind: 'penguin', body: '#2f7df6', sub: '#ffffff', skin: '#27407e' },
  { name: 'モカ', kind: 'bear', body: '#f08a24', sub: '#5b3a24', skin: '#b9794a' },
  { name: 'ユズ', kind: 'chick', body: '#f6c61d', sub: '#ff7a3c', skin: '#ffe66b' },
  { name: 'スミレ', kind: 'rabbit', body: '#8a5cf0', sub: '#ffd0ee', skin: '#f6f1ff' },
  { name: 'サンゴ', kind: 'octo', body: '#e8488f', sub: '#ffe0b0', skin: '#ff8a7a' },
  { name: 'クロ', kind: 'cat', body: '#33405e', sub: '#4fe0d8', skin: '#4a4f6a' },
];
const eye = (b, x, y, z, s = .17) => { b.add(G.ball, '#ffffff', x, y, z, { s: [s, s * 1.25, s * .6] }); b.add(G.ball, '#151a30', x * .92, y, z + s * .45, { s: [s * .55, s * .8, s * .4] }); };
function rider(b, r) {
  const y = 1.75, z = -.15, k = r.skin; b.add(G.ball, r.kind === 'octo' ? k : r.sub, 0, 1.02, z - .05, { s: [.46, .5, .42] });
  b.add(G.ball, k, 0, y, z, { s: r.kind === 'robot' ? [.66, .56, .58] : [.66, .62, .6] });
  eye(b, .25, y + .08, z + .5); eye(b, -.25, y + .08, z + .5);
  for (const s of [1, -1]) {
    if (r.kind !== 'octo') b.add(G.ball, k, s * .5, 1.08, .28, { s: [.15, .15, .34], r: [.3, -s * .4, 0] });
    if (r.kind === 'cat') b.add(G.cone, k, s * .38, y + .62, z, { s: [.22, .42, .16], r: [0, 0, -s * .3] });
    if (r.kind === 'bear') { b.add(G.ball, k, s * .48, y + .5, z, { s: .22 }); b.add(G.ball, r.sub, s * .48, y + .5, z + .13, { s: .12 }); }
    if (r.kind === 'rabbit') { b.add(G.cap, k, s * .24, y + .95, z - .1, { s: [.14, .3, .11], r: [-.3, 0, -s * .15] }); }
    if (r.kind === 'frog') { b.add(G.ball, k, s * .32, y + .5, z + .15, { s: .26 }); eye(b, s * .32, y + .54, z + .36, .16); }
    if (r.kind === 'robot') b.add(G.cyl, r.sub, s * .68, y, z, { s: [.17, .16, .17], r: [0, 0, Math.PI / 2] });
    if (r.kind === 'octo') for (const q of [.1, -.35]) b.add(G.ball, k, s * .48, .95, q, { s: [.24, .14, .2] });
    if (r.kind === 'penguin') b.add(G.ball, '#ffffff', s * .2, y - .1, z + .3, { s: [.3, .38, .3] });
  }
  if (r.kind === 'penguin' || r.kind === 'chick') b.add(G.cone, '#ff9a2e', 0, y - .12, z + .68, { s: [.15, .3, .1], r: [Math.PI / 2, 0, 0] });
  if (r.kind === 'chick') b.add(G.ball, '#ff7a3c', 0, y + .68, z, { s: [.08, .24, .16], r: [-.4, 0, 0] });
  if (r.kind === 'bear') { b.add(G.ball, '#ffe3c2', 0, y - .16, z + .5, { s: [.24, .17, .18] }); b.add(G.ball, '#2a1a12', 0, y - .1, z + .67, { s: .08 }); }
  if (r.kind === 'robot') { b.add(G.cyl, '#8796ad', 0, y + .68, z, { s: [.04, .3, .04] }); b.add(G.ball, r.sub, 0, y + .88, z, { s: .13 }); }
  if (r.kind === 'octo') b.add(G.ball, '#c93d55', 0, y - .22, z + .6, { s: [.13, .13, .1] });
}
let shared;
export function makeKartMesh(r) {
  shared ||= { mat: toon(), out: outlineMat(.05), wing: toon({ side: THREE.DoubleSide }) };
  const b = new Builder();
  // マシン：しずく形の胴、左右の浮き、うしろの吹き出し口
  b.add(G.ball, r.body, 0, .62, .1, { s: [.92, .42, 1.75] }).add(G.ball, r.sub, 0, .74, 1.05, { s: [.5, .27, .72] }).add(G.ball, '#26304f', 0, .86, -.15, { s: [.6, .3, .72] });
  for (const s of [1, -1]) {
    b.add(G.cap, r.body, s * 1.08, .45, -.15, { s: [.27, .8, .24], r: [Math.PI / 2, 0, 0] }).add(G.ball, r.sub, s * 1.08, .45, .98, { s: [.24, .22, .32] });
    b.add(G.cyl, '#5d6c8c', s * .5, .62, -1.5, { s: [.27, .5, .27], r: [Math.PI / 2, 0, 0] }).add(G.ball, '#9ff0ff', s * .5, .62, -1.76, { s: [.2, .2, .08] });
    b.add(G.ball, r.sub, s * .62, 1.1, -1.35, { s: [.09, .42, .34], r: [-.35, 0, -s * .25] });
  }
  rider(b, r);
  const geo = b.build(), g = new THREE.Group(), body = new THREE.Group(), mesh = new THREE.Mesh(geo, shared.mat), out = new THREE.Mesh(geo, shared.out);
  mesh.castShadow = true; body.add(mesh, out); g.add(body);
  // 滑空のときに開く羽
  const wings = [1, -1].map(s => { const w = new Builder(); w.add(G.ball, r.sub, s * 1.35, 0, -.25, { s: [1.35, .07, .62], r: [0, s * .3, s * .12] }).add(G.ball, r.body, s * 2.2, .12, -.55, { s: [.6, .09, .36], r: [0, s * .5, s * .2] }); const m = new THREE.Mesh(w.build(), shared.wing); m.position.set(s * .7, .72, -.1); m.scale.setScalar(.001); body.add(m); return m; });
  g.userData = { body, out, wings, open: 0, roll: 0, pitch: 0, yaw: 0, mesh }; return g;
}
// のりもの目線のときに見える、機体の前・計器・ハンドルと手。原点と向きは機体と同じ
export function makeCockpit(r) {
  const b = new Builder(), w = new Builder(), hand = r.kind === 'octo' ? r.body : r.skin;
  b.add(G.ball, r.body, 0, .55, 1.0, { s: [.95, .52, 1.55] }).add(G.ball, r.sub, 0, .8, 1.75, { s: [.42, .27, .75] }).add(G.ball, '#26304f', 0, .86, .5, { s: [.8, .36, .4] });
  for (const s of [1, -1]) b.add(G.cap, r.body, s * 1.35, .5, .9, { s: [.26, .8, .24], r: [Math.PI / 2, 0, 0] }).add(G.ball, r.sub, s * 1.35, .5, 2.0, { s: [.24, .22, .32] });
  w.add(G.ring, '#26304f', 0, 0, 0, { s: .28 }).add(G.box, '#26304f', 0, 0, 0, { s: [.56, .07, .05] }).add(G.ball, r.sub, 0, 0, -.03, { s: [.1, .1, .05] });
  for (const s of [1, -1]) w.add(G.ball, hand, s * .31, .02, -.03, { s: [.1, .12, .1] });
  const g = new THREE.Group(), hull = new THREE.Mesh(b.build(), shared.mat), out = new THREE.Mesh(hull.geometry, shared.out), wheel = new THREE.Mesh(w.build(), shared.mat), hold = new THREE.Group();
  hold.position.set(0, 1.1, .62); hold.rotation.x = .35; hold.add(wheel); const lamps = [-.16, 0, .16].map(x => { const m = new THREE.Mesh(G.ball, new THREE.MeshBasicMaterial({ color: '#46507a' })); m.scale.set(.05, .05, .03); m.position.set(x, 1.19, .84); g.add(m); return m; });
  g.add(hull, out, hold); g.userData = { wheel, lamps, out }; return g;
}
