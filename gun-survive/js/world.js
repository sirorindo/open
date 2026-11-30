// 工業島マップ：形はすべてコードで組む。静的な形は材質ごとに1つのメッシュへまとめ、描画回数を少なくする。
// 当たり判定は軸に沿った箱（box）と縦の円柱（cyl）だけ。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _c = new THREE.Color();

// 色（16進は sRGB として扱い、線形に直す）
const C = {
  concrete: 0x9a9890, concreteDark: 0x6f6e69, asphalt: 0x4a4c50, seam: 0x5d5c58,
  yellow: 0xf2b51e, black: 0x22252a, white: 0xe8e8e2, red: 0xc63a2e,
  steel: 0x5b6670, steelDark: 0x3b434b, rust: 0x8a4a2c, grating: 0x4c545c,
  cOrange: 0xd8692a, cTeal: 0x2f8c8a, cBrick: 0x8e3b2c, cCream: 0xd9cfae, cBlue: 0x2f5e9e, cGreen: 0x4f7d3a, cGrey: 0x8a9095,
  wood: 0x9a7448, tank: 0xd7dadb, tankBand: 0x9aa3aa, wall: 0xb9b4a6, roof: 0x6c7378,
};
const CONTAINER_COLORS = [C.cOrange, C.cTeal, C.cBrick, C.cCream, C.cBlue, C.cGreen, C.cGrey];

// 決まった並びの乱数（毎回同じ島になる）
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.boxes = [];       // {min:[x,y,z], max:[x,y,z]}
    this.cyls = [];        // {x,z,r,y0,y1}
    this.parts = { std: [], metal: [], glow: [] };
    this.targetSpots = []; // 的の置き場 {pos:Vector3, facing:yaw, move?:{axis,amp,speed}}
    this.swarmHomes = [];  // スウォーマーの巣
    this.spawn = { pos: new THREE.Vector3(0, 0, 46), yaw: 0 };
    this.lamps = [];
    this.rand = rng(20261129);
    this.build();
    this.finish();
  }

  // ---------- 形を足す ----------
  addGeo(geo, color, mat = 'std', ao = true) {
    if (geo.attributes.uv) geo.deleteAttribute('uv');
    const pos = geo.attributes.position;
    const n = pos.count;
    const col = new Float32Array(n * 3);
    let r, g, b;
    if (Array.isArray(color)) { [r, g, b] = color; }
    else { _c.set(color); r = _c.r; g = _c.g; b = _c.b; }
    geo.computeBoundingBox();
    const y0 = geo.boundingBox.min.y, h = Math.max(0.01, geo.boundingBox.max.y - y0);
    const span = Math.min(h, 2.2);
    for (let i = 0; i < n; i++) {
      let k = 1;
      if (ao && mat !== 'glow') k = 0.62 + 0.38 * Math.min(1, (pos.getY(i) - y0) / span);
      col[i * 3] = r * k; col[i * 3 + 1] = g * k; col[i * 3 + 2] = b * k;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts[mat].push(geo);
  }

  // x,z は中心、y0 は底の高さ
  box(cx, y0, cz, w, h, d, color, opt = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(cx, y0 + h / 2, cz);
    this.addGeo(g, color, opt.mat || 'std', opt.ao !== false);
    if (opt.collide !== false) this.addBox(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2);
  }
  addBox(x0, y0, z0, x1, y1, z1) { this.boxes.push({ min: [x0, y0, z0], max: [x1, y1, z1] }); }

  cyl(cx, y0, cz, r, h, color, opt = {}) {
    const g = new THREE.CylinderGeometry(opt.rTop ?? r, r, h, opt.seg || 20, 1, !!opt.open);
    g.translate(cx, y0 + h / 2, cz);
    this.addGeo(g, color, opt.mat || 'std', opt.ao !== false);
    if (opt.collide !== false) this.cyls.push({ x: cx, z: cz, r, y0, y1: y0 + h });
  }

  // 回した形（当たり判定なし：飾り用）
  deco(geo, color, mat = 'std', ao = false) { this.addGeo(geo, color, mat, ao); }

  beam(ax, ay, az, bx, by, bz, t, color, mat = 'metal') {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(t, t, len);
    const m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0));
    g.applyMatrix4(m);
    g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    this.deco(g, color, mat);
  }

  // 階段：(x0,z0)〜(x1,z1) の帯を、dir 方向へ上がる。段は下まで詰まった箱。
  stairs(x0, z0, x1, z1, dir, baseY, rise, steps, color = C.concreteDark) {
    const sh = rise / steps;
    for (let i = 0; i < steps; i++) {
      const top = baseY + sh * (i + 1);
      let a0 = x0, a1 = x1, b0 = z0, b1 = z1;
      const f0 = i / steps, f1 = (i + 1) / steps;
      if (dir === '-z') { b1 = z1 - (z1 - z0) * f0; b0 = z1 - (z1 - z0) * f1; }
      if (dir === '+z') { b0 = z0 + (z1 - z0) * f0; b1 = z0 + (z1 - z0) * f1; }
      if (dir === '-x') { a1 = x1 - (x1 - x0) * f0; a0 = x1 - (x1 - x0) * f1; }
      if (dir === '+x') { a0 = x0 + (x1 - x0) * f0; a1 = x0 + (x1 - x0) * f1; }
      const col = i % 2 ? color : shade(color, 0.92);
      this.box((a0 + a1) / 2, baseY, (b0 + b1) / 2, a1 - a0, top - baseY, b1 - b0, col);
      // 段の先に黄色い線
      const ny = top + 0.005;
      if (dir === '-z') this.box((a0 + a1) / 2, ny - 0.02, b1 - 0.06, a1 - a0, 0.03, 0.1, C.yellow, { collide: false, ao: false });
      if (dir === '+z') this.box((a0 + a1) / 2, ny - 0.02, b0 + 0.06, a1 - a0, 0.03, 0.1, C.yellow, { collide: false, ao: false });
      if (dir === '-x') this.box(a1 - 0.06, ny - 0.02, (b0 + b1) / 2, 0.1, 0.03, b1 - b0, C.yellow, { collide: false, ao: false });
      if (dir === '+x') this.box(a0 + 0.06, ny - 0.02, (b0 + b1) / 2, 0.1, 0.03, b1 - b0, C.yellow, { collide: false, ao: false });
    }
  }

  // 手すり（直線）。当たり判定あり（細い箱）
  rail(x0, z0, x1, z1, y, color = C.yellow) {
    const h = 1.05, t = 0.07;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // 上の棒と中の棒
    if (alongX) {
      this.box(cx, y + h - t, cz, len, t, t, color, { mat: 'metal', collide: false, ao: false });
      this.box(cx, y + 0.5, cz, len, t * 0.8, t * 0.8, color, { mat: 'metal', collide: false, ao: false });
      this.addBox(Math.min(x0, x1), y, cz - 0.06, Math.max(x0, x1), y + h, cz + 0.06);
    } else {
      this.box(cx, y + h - t, cz, t, t, len, color, { mat: 'metal', collide: false, ao: false });
      this.box(cx, y + 0.5, cz, t * 0.8, t * 0.8, len, color, { mat: 'metal', collide: false, ao: false });
      this.addBox(cx - 0.06, y, Math.min(z0, z1), cx + 0.06, y + h, Math.max(z0, z1));
    }
    const posts = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= posts; i++) {
      const f = i / posts;
      this.box(x0 + (x1 - x0) * f, y, z0 + (z1 - z0) * f, t, h, t, color, { mat: 'metal', collide: false, ao: false });
    }
  }

  // 階段の横の手すり（斜め）。a が下の端、b が上の端（x か z の直線）
  stairRail(ax, az, bx, bz, ya, yb, color = C.yellow) {
    this.beam(ax, ya + 1.0, az, bx, yb + 1.0, bz, 0.07, color);
    this.beam(ax, ya + 0.5, az, bx, yb + 0.5, bz, 0.06, color);
    for (const f of [0, 0.5, 1]) {
      const x = ax + (bx - ax) * f, z = az + (bz - az) * f, y = ya + (yb - ya) * f;
      this.box(x, y, z, 0.07, 1.05, 0.07, color, { mat: 'metal', collide: false, ao: false });
    }
    if (Math.abs(bx - ax) > Math.abs(bz - az)) this.addBox(Math.min(ax, bx), ya, az - 0.06, Math.max(ax, bx), yb + 1.05, az + 0.06);
    else this.addBox(ax - 0.06, ya, Math.min(az, bz), ax + 0.06, yb + 1.05, Math.max(az, bz));
  }

  // 黄色と黒のしま（ふちの注意）
  stripes(x0, z0, x1, z1, y, w = 0.25) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.floor(len / 0.6));
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const cx = x0 + (x1 - x0) * f, cz = z0 + (z1 - z0) * f;
      const seg = len / n;
      const col = i % 2 ? C.black : C.yellow;
      if (alongX) this.box(cx, y, cz, seg, 0.012, w, col, { collide: false, ao: false });
      else this.box(cx, y, cz, w, 0.012, seg, col, { collide: false, ao: false });
    }
  }

  // コンテナ（長さ L、向き axis='x' か 'z'）。波板のうねを付ける
  container(cx, y0, cz, axis, color, L = 6.1) {
    const W = 2.44, H = 2.6;
    const w = axis === 'x' ? L : W, d = axis === 'x' ? W : L;
    this.box(cx, y0, cz, w, H, d, color);
    const dark = shade(color, 0.78), light = shade(color, 1.08);
    // うね（長い面）
    const n = Math.floor((L - 0.4) / 0.42);
    for (let i = 0; i < n; i++) {
      const t = -L / 2 + 0.3 + (i + 0.5) * ((L - 0.6) / n);
      if (axis === 'x') {
        this.box(cx + t, y0 + 0.12, cz - W / 2 - 0.035, 0.16, H - 0.24, 0.07, dark, { collide: false });
        this.box(cx + t, y0 + 0.12, cz + W / 2 + 0.035, 0.16, H - 0.24, 0.07, dark, { collide: false });
      } else {
        this.box(cx - W / 2 - 0.035, y0 + 0.12, cz + t, 0.07, H - 0.24, 0.16, dark, { collide: false });
        this.box(cx + W / 2 + 0.035, y0 + 0.12, cz + t, 0.07, H - 0.24, 0.16, dark, { collide: false });
      }
    }
    // 角の金具と上下のわく
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      this.box(cx + sx * (w / 2 - 0.1), y0, cz + sz * (d / 2 - 0.1), 0.24, H, 0.24, shade(color, 0.6), { collide: false });
    }
    this.box(cx, y0 + H - 0.14, cz, w + 0.04, 0.16, d + 0.04, light, { collide: false });
    // 扉側（片方の端）に縦の棒
    if (axis === 'x') {
      for (const s of [-0.5, 0.5]) this.box(cx + L / 2 + 0.03, y0 + 0.2, cz + s * 0.9, 0.06, H - 0.4, 0.07, C.steelDark, { mat: 'metal', collide: false });
    } else {
      for (const s of [-0.5, 0.5]) this.box(cx + s * 0.9, y0 + 0.2, cz + L / 2 + 0.03, 0.07, H - 0.4, 0.06, C.steelDark, { mat: 'metal', collide: false });
    }
    return y0 + H;
  }

  crate(cx, y0, cz, s = 1.2) {
    this.box(cx, y0, cz, s, s, s, C.wood);
    const dk = shade(C.wood, 0.7);
    this.box(cx, y0 + s * 0.45, cz, s + 0.04, s * 0.1, s + 0.04, dk, { collide: false });
    this.box(cx, y0 + s - 0.06, cz, s + 0.03, 0.08, s + 0.03, dk, { collide: false });
    return y0 + s;
  }

  lamp(x, z, y0 = 0, rot = 0) {
    this.cyl(x, y0, z, 0.12, 6.5, C.steelDark, { mat: 'metal', seg: 8 });
    const ax = Math.sin(rot) * 1.1, az = Math.cos(rot) * 1.1;
    this.beam(x, y0 + 6.4, z, x + ax, y0 + 6.5, z + az, 0.1, C.steelDark);
    this.box(x + ax, y0 + 6.25, z + az, 0.7, 0.2, 0.45, C.steelDark, { mat: 'metal', collide: false });
    this.box(x + ax, y0 + 6.17, z + az, 0.56, 0.06, 0.34, [5.0, 3.9, 2.3], { mat: 'glow', collide: false });
    this.lamps.push(new THREE.Vector3(x + ax, y0 + 6.1, z + az));
  }

  // ---------- 島を組む ----------
  build() {
    const R = this.rand;
    const HALF = 60;

    // 地面（コンクリートの板）と岸壁
    this.box(0, -3, 0, HALF * 2, 3, HALF * 2, C.concrete);
    // 板の継ぎ目
    for (let i = -HALF + 10; i < HALF; i += 10) {
      this.box(i, 0, 0, 0.08, 0.004, HALF * 2, C.seam, { collide: false, ao: false });
      this.box(0, 0, i, HALF * 2, 0.004, 0.08, C.seam, { collide: false, ao: false });
    }
    // 道の白線・黄線
    this.box(0, 0, 27, 100, 0.006, 0.25, C.yellow, { collide: false, ao: false });
    this.box(0, 0, -25, 100, 0.006, 0.25, C.yellow, { collide: false, ao: false });
    for (let x = -46; x <= 46; x += 6) this.box(x, 0, 31, 3, 0.006, 0.18, C.white, { collide: false, ao: false });
    // 島のふち：低いブロックと見えない壁
    for (let a = -HALF + 2; a < HALF - 1; a += 4) {
      for (const [x, z, ax] of [[a, HALF - 0.6, 'x'], [a, -HALF + 0.6, 'x'], [HALF - 0.6, a, 'z'], [-HALF + 0.6, a, 'z']]) {
        if (ax === 'x') this.box(x, 0, z, 3.4, 0.9, 0.8, C.concreteDark);
        else this.box(x, 0, z, 0.8, 0.9, 3.4, C.concreteDark);
      }
    }
    this.stripes(-HALF + 1, HALF - 1.2, HALF - 1, HALF - 1.2, 0, 0.3);
    this.addBox(-HALF - 5, -5, HALF - 0.3, HALF + 5, 40, HALF + 5);
    this.addBox(-HALF - 5, -5, -HALF - 5, HALF + 5, 40, -HALF + 0.3);
    this.addBox(HALF - 0.3, -5, -HALF - 5, HALF + 5, 40, HALF + 5);
    this.addBox(-HALF - 5, -5, -HALF - 5, -HALF + 0.3, 40, HALF + 5);
    // 係船柱
    for (let x = -50; x <= 50; x += 20) this.cyl(x, 0, HALF - 2.2, 0.3, 0.7, C.black, { seg: 10, rTop: 0.4 });

    this.buildRange();
    this.buildYard(R);
    this.buildCrane();
    this.buildTerrace(R);
    this.buildFrame();
    this.buildTanks();
    this.buildWarehouse();
    this.buildDistant();

    // 街灯
    this.lamp(-8, 34, 0, Math.PI); this.lamp(10, 34, 0, Math.PI);
    this.lamp(-16, 2, 0, Math.PI / 2); this.lamp(16, -2, 0, -Math.PI / 2);
    this.lamp(30, 22, 0, 0); this.lamp(-28, -26, 0, Math.PI);
    this.lamp(52, -30, 0, -Math.PI / 2);

    // スウォーマーの巣
    this.swarmHomes.push(new THREE.Vector3(0, 7, 0));
    this.swarmHomes.push(new THREE.Vector3(-44, 11, -46));
    this.swarmHomes.push(new THREE.Vector3(34, 14, -42));
  }

  // 射撃場（南西）：西へ向かって撃つ
  buildRange() {
    this.box(-40, 0, 43, 36, 0.02, 26, C.asphalt, { collide: false, ao: false });
    // 横のかべ・奥の土手
    this.box(-40, 0, 29.6, 36, 2.6, 0.6, C.wall);
    this.box(-40, 0, 56.4, 36, 2.6, 0.6, C.wall);
    this.box(-57.5, 0, 43, 2, 5, 27.4, C.concreteDark);
    this.stripes(-57.9 + 1.4, 30.2, -57.9 + 1.4, 55.8, 5.0, 0.3);
    // 撃つ場所の台（真ん中に通り道）
    this.box(-21.5, 0, 36.5, 0.7, 1.0, 9, C.steelDark, { mat: 'metal' });
    this.box(-21.5, 0, 50.5, 0.7, 1.0, 9, C.steelDark, { mat: 'metal' });
    this.box(-21.5, 1.0, 36.5, 0.9, 0.06, 9.2, C.wood, { collide: false });
    this.box(-21.5, 1.0, 50.5, 0.9, 0.06, 9.2, C.wood, { collide: false });
    this.box(-22.4, 0, 43, 0.25, 0.008, 26, C.yellow, { collide: false, ao: false });
    // 距離の目印（10m ごとの白線）
    for (const x of [-32, -42, -52]) this.box(x, 0, 43, 0.2, 0.008, 25, C.white, { collide: false, ao: false });
    // 的
    this.targetSpots.push({ pos: new THREE.Vector3(-32, 0, 36), facing: -Math.PI / 2 });
    this.targetSpots.push({ pos: new THREE.Vector3(-32, 0, 50), facing: -Math.PI / 2 });
    this.targetSpots.push({ pos: new THREE.Vector3(-42, 0, 43), facing: -Math.PI / 2 });
    this.targetSpots.push({ pos: new THREE.Vector3(-52, 0, 35), facing: -Math.PI / 2 });
    this.targetSpots.push({ pos: new THREE.Vector3(-52, 0, 51), facing: -Math.PI / 2 });
    this.targetSpots.push({ pos: new THREE.Vector3(-46, 0, 43), facing: -Math.PI / 2, move: { axis: 'z', amp: 8, speed: 0.55 } });
    // 動く的のレール
    this.box(-46, 0, 43, 0.3, 0.12, 18, C.steel, { mat: 'metal', collide: false });
  }

  // コンテナ置き場（中央）
  buildYard(R) {
    const xs = [-24, -16, -8, 8, 16, 24];
    const zs = [-17, -9.5, 9.5, 17];
    let ci = 0;
    const heights = [
      [2, 1, 2, 1, 3, 2],
      [1, 2, 1, 2, 1, 1],
      [2, 1, 1, 1, 2, 1],
      [1, 3, 2, 2, 1, 2],
    ];
    zs.forEach((z, zi) => xs.forEach((x, xi) => {
      const n = heights[zi][xi];
      let y = 0;
      for (let k = 0; k < n; k++) {
        const col = CONTAINER_COLORS[(ci++ * 3 + zi) % CONTAINER_COLORS.length];
        y = this.container(x + (k % 2 ? 0.15 : 0), y, z, 'z', col);
      }
    }));
    // 広場まわりの横向きコンテナ（かくれる場所）
    this.container(-3, 0, -5.6, 'x', C.cBlue);
    this.container(3, 0, 5.8, 'x', C.cOrange);
    // 木箱：コンテナの上へのぼる足場
    this.crate(-21.9, 0, -9.5); this.crate(-21.9, 0, -8.3, 1.0);
    this.crate(9.9, 0, 9.5); this.crate(9.9, 0, -17); this.crate(11.1, 0, -17, 0.9);
    this.crate(9.3, 0, -1.5); this.crate(-10, 0, 2); this.crate(-11, 0, 3.1, 0.9);
    // コンテナの上の的
    this.targetSpots.push({ pos: new THREE.Vector3(-8, 5.2, -17), facing: Math.PI });
  }

  // 門型クレーン（北・中央）
  buildCrane() {
    const z0 = -33, z1 = -27, H = 15;
    for (const x of [-13, 13]) for (const z of [z0, z1]) {
      this.box(x, 0, z, 1.0, H, 1.0, C.yellow, { mat: 'metal' });
    }
    for (const z of [z0, z1]) this.box(0, H, z, 29, 1.4, 1.2, C.yellow, { mat: 'metal', collide: false });
    for (const x of [-13, 13]) this.box(x, H - 1.0, -30, 1.0, 1.0, 7, C.yellow, { mat: 'metal', collide: false });
    for (const x of [-13, 13]) {
      this.beam(x, 1, z0, x, H - 1, z1, 0.25, C.yellow);
      this.box(x, 0, (z0 + z1) / 2, 1.6, 0.6, 7.6, C.black, { collide: false });
    }
    this.box(3, H + 1.4, -30, 4, 2.2, 7.4, C.white, { mat: 'metal', collide: false });
    this.box(3, H - 2.2, -30, 2.2, 1.6, 2.2, C.steelDark, { mat: 'metal', collide: false });
    this.beam(2.2, H - 0.6, -30, 2.2, H - 2.2, -30, 0.05, C.black);
    this.beam(3.8, H - 0.6, -30, 3.8, H - 2.2, -30, 0.05, C.black);
    this.box(3, H + 0.2, -33.65, 3.8, 1.0, 0.1, [4.0, 1.0, 0.6], { mat: 'glow', collide: false });
    // つり下げたコンテナ（当たり判定あり：下はくぐれる）
    this.container(3, 8.2, -30, 'x', C.cTeal);
  }

  // 高台（北西）：上へは階段で
  buildTerrace(R) {
    const x0 = -58, x1 = -30, z0 = -58, z1 = -32, H = 4.5;
    this.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, H, z1 - z0, C.concreteDark);
    // かべの柱で立体感
    for (let x = x0 + 3; x < x1; x += 4) this.box(x, 0, z1 + 0.15, 0.6, H, 0.3, C.concrete, { collide: false });
    for (let z = z0 + 3; z < z1; z += 4) this.box(x1 + 0.15, 0, z, 0.3, H, 0.6, C.concrete, { collide: false });
    this.box((x0 + x1) / 2, H, (z0 + z1) / 2, x1 - x0, 0.02, z1 - z0, C.concrete, { collide: false, ao: false });
    // 階段（南から北へ上がる）
    this.stairs(-46, -32, -41, -23.8, '-z', 0, H, 12);
    this.stairRail(-46.1, -23.8, -46.1, -32, 0, H);
    this.stairRail(-40.9, -23.8, -40.9, -32, 0, H);
    // ふちの手すり（階段の口はあける）
    this.rail(x0 + 0.5, z1 - 0.2, -46.2, z1 - 0.2, H);
    this.rail(-40.8, z1 - 0.2, x1 - 0.3, z1 - 0.2, H);
    this.rail(x1 - 0.2, z0 + 0.5, x1 - 0.2, z1 - 0.3, H);
    this.rail(x0 + 0.2, z0 + 0.3, x0 + 0.2, z1 - 0.3, H);
    this.rail(x0 + 0.3, z0 + 0.2, x1 - 0.3, z0 + 0.2, H);
    this.stripes(x0 + 0.5, z1 - 0.5, x1 - 0.5, z1 - 0.5, H, 0.3);
    // 上の物：コンテナ・木箱・無線のやぐら
    this.container(-52, H, -50, 'x', C.cBrick);
    this.container(-52, H + 2.6, -50, 'x', C.cCream);
    this.container(-38, H, -54, 'z', C.cGreen);
    this.crate(-44, H, -40); this.crate(-42.8, H, -40); this.crate(-43.4, H + 1.2, -40);
    this.crate(-35, H, -44, 1.0);
    // やぐら
    const mx = -50, mz = -38;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.beam(mx + sx * 1.4, H, mz + sz * 1.4, mx + sx * 0.3, H + 14, mz + sz * 0.3, 0.14, C.red);
    for (let y = 2; y < 14; y += 3) {
      const s = 1.4 - (y / 14) * 1.1;
      this.beam(mx - s, H + y, mz - s, mx + s, H + y, mz - s, 0.08, C.white);
      this.beam(mx - s, H + y, mz + s, mx + s, H + y, mz + s, 0.08, C.white);
      this.beam(mx - s, H + y, mz - s, mx - s, H + y, mz + s, 0.08, C.white);
      this.beam(mx + s, H + y, mz - s, mx + s, H + y, mz + s, 0.08, C.white);
    }
    this.addBox(mx - 1.5, H, mz - 1.5, mx + 1.5, H + 3, mz + 1.5);
    this.box(mx, H + 14, mz, 0.35, 0.35, 0.35, [6, 0.8, 0.5], { mat: 'glow', collide: false });
    this.blinkPos = new THREE.Vector3(mx, H + 14.2, mz);
    this.targetSpots.push({ pos: new THREE.Vector3(-36, H, -36), facing: -Math.PI * 0.75 });
  }

  // 鉄骨のやぐら（北東）：2つの床
  buildFrame() {
    const xs = [22, 30, 38, 46], zs = [-54, -46, -38, -30];
    const L1 = 4, L2 = 8.5, T = 0.15;
    for (const x of xs) for (const z of zs) {
      this.box(x, 0, z, 0.45, L2 + 3.2, 0.45, C.steel, { mat: 'metal' });
      this.box(x, 0, z, 0.9, 0.3, 0.9, C.concreteDark);
    }
    // 床1（ぜんぶ）・床2（北半分）
    this.box(34, L1 - T, -42, 24.6, T, 24.6, C.grating, { mat: 'metal' });
    this.box(34, L2 - T, -48, 24.6, T, 12.6, C.grating, { mat: 'metal' });
    // 床の下のはり
    for (const z of zs) {
      this.box(34, L1 - T - 0.35, z, 24.6, 0.35, 0.25, C.rust, { mat: 'metal', collide: false });
    }
    for (const x of xs) this.box(x, L1 - T - 0.35, -42, 0.25, 0.35, 24.6, C.rust, { mat: 'metal', collide: false });
    for (const x of xs) this.box(x, L2 - T - 0.35, -48, 0.25, 0.35, 12.6, C.rust, { mat: 'metal', collide: false });
    this.box(34, L2 - T - 0.35, -42, 24.6, 0.35, 0.25, C.rust, { mat: 'metal', collide: false });
    this.box(34, L2 - T - 0.35, -54, 24.6, 0.35, 0.25, C.rust, { mat: 'metal', collide: false });
    // 屋根のはり
    for (const z of zs) this.box(34, L2 + 3.0, z, 24.6, 0.3, 0.3, C.steel, { mat: 'metal', collide: false });
    // 北の面に すじかい
    for (let i = 0; i < 3; i++) {
      const a = xs[i], b = xs[i + 1];
      this.beam(a, 0.3, -54.1, b, L1 - 0.5, -54.1, 0.16, C.rust);
      this.beam(b, 0.3, -54.1, a, L1 - 0.5, -54.1, 0.16, C.rust);
      this.beam(a, L1, -54.1, b, L2 - 0.5, -54.1, 0.16, C.rust);
      this.beam(b, L1, -54.1, a, L2 - 0.5, -54.1, 0.16, C.rust);
    }
    // 地面→床1の階段（南側、北へ上がる）
    this.stairs(24, -29.7, 27, -18.6, '-z', 0, L1, 11, C.steelDark);
    this.stairRail(23.9, -18.6, 23.9, -29.7, 0, L1);
    this.stairRail(27.1, -18.6, 27.1, -29.7, 0, L1);
    // 床1→床2の階段（床1の上、北へ上がる）
    this.stairs(41.5, -41.7, 44.5, -30.6, '-z', L1, L2 - L1, 12, C.steelDark);
    this.stairRail(41.4, -30.6, 41.4, -41.7, L1, L2);
    this.stairRail(44.6, -30.6, 44.6, -41.7, L1, L2);
    // 床1のふちの手すり（階段の口はあける）
    this.rail(21.8, -29.85, 23.8, -29.85, L1);
    this.rail(27.2, -29.85, 46.2, -29.85, L1);
    this.rail(46.15, -54, 46.15, -29.8, L1);
    this.rail(21.85, -54, 21.85, -29.8, L1);
    // 床2のふち
    this.rail(21.85, -41.9, 41.3, -41.9, L2);
    this.rail(44.7, -41.9, 46.15, -41.9, L2);
    this.rail(21.85, -54.15, 46.15, -54.15, L2);
    this.rail(21.85, -54.15, 46.15, -54.15, L1);
    this.rail(46.15, -54, 46.15, -41.9, L2);
    this.rail(21.85, -54, 21.85, -41.9, L2);
    this.stripes(22, -41.8, 46, -41.8, L2, 0.3);
    // 上の荷物
    this.crate(28, L1, -50); this.crate(29.2, L1, -50); this.crate(40, L2, -51, 1.0);
    this.box(36, L1, -34, 3, 1.1, 1.6, C.steelDark, { mat: 'metal' });
    this.targetSpots.push({ pos: new THREE.Vector3(26, L2, -46), facing: Math.PI * 0.75 });
  }

  // タンク（東）
  buildTanks() {
    const tanks = [[47, 2, 6.5, 10], [47, 19, 5, 8]];
    for (const [x, z, r, h] of tanks) {
      this.cyl(x, 0, z, r, h, C.tank, { seg: 32 });
      for (let y = 1.8; y < h; y += 2.4) this.cyl(x, y, z, r + 0.06, 0.18, C.tankBand, { seg: 32, collide: false });
      this.cyl(x, h, z, r, 1.0, C.tankBand, { seg: 32, rTop: r * 0.25, collide: false });
      // はしご
      const lx = x - r - 0.2;
      this.box(lx, 0, z - 0.3, 0.06, h, 0.06, C.yellow, { mat: 'metal', collide: false });
      this.box(lx, 0, z + 0.3, 0.06, h, 0.06, C.yellow, { mat: 'metal', collide: false });
      for (let y = 0.3; y < h; y += 0.4) this.box(lx, y, z, 0.05, 0.05, 0.6, C.yellow, { mat: 'metal', collide: false, ao: false });
      // 足もとの土台
      this.cyl(x, 0, z, r + 0.6, 0.25, C.concreteDark, { seg: 32 });
    }
    // 配管のラック（下をくぐれる）
    for (let z = -12; z <= 28; z += 8) {
      this.box(36, 0, z, 0.3, 4.2, 0.3, C.steel, { mat: 'metal' });
      this.box(36, 3.9, z, 2.8, 0.25, 0.3, C.steel, { mat: 'metal', collide: false });
    }
    const pipe = (x, y, r, col) => {
      const g = new THREE.CylinderGeometry(r, r, 40, 12);
      g.rotateX(Math.PI / 2); g.translate(x, y, 8);
      this.deco(g, col, 'metal');
    };
    pipe(35.2, 4.4, 0.28, C.tankBand); pipe(36.0, 4.4, 0.22, C.red); pipe(36.8, 4.4, 0.32, C.cGreen);
    this.addBox(34.6, 3.9, -12, 37.4, 4.8, 28);
  }

  // 倉庫（南東）
  buildWarehouse() {
    const x0 = 20, x1 = 44, z0 = 34, z1 = 54, H = 8;
    this.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, H, z1 - z0, C.wall);
    this.box((x0 + x1) / 2, H, (z0 + z1) / 2, x1 - x0 + 0.8, 0.6, z1 - z0 + 0.8, C.roof, { collide: false });
    // シャッター
    for (const cx of [25, 32, 39]) {
      this.box(cx, 0, z0 - 0.06, 4.4, 4.6, 0.12, C.steel, { mat: 'metal', collide: false });
      for (let y = 0.3; y < 4.6; y += 0.3) this.box(cx, y, z0 - 0.13, 4.4, 0.04, 0.04, C.steelDark, { collide: false, ao: false });
      this.box(cx, 4.7, z0 - 0.08, 4.8, 0.14, 0.18, C.yellow, { collide: false, ao: false });
    }
    // 光る窓
    for (let x = x0 + 2; x < x1 - 1; x += 3) this.box(x, 6.0, z0 - 0.04, 1.8, 0.6, 0.06, [1.6, 2.4, 2.8], { mat: 'glow', collide: false });
    // 荷おろし台と階段
    this.box(32, 0, 31.5, 20, 1.2, 5, C.concreteDark);
    this.stripes(22.2, 29.1, 41.8, 29.1, 1.2, 0.3);
    this.stairs(42.2, 29.5, 44.6, 33.6, '-x', 0, 1.2, 3);
    this.container(27, 1.2, 31.8, 'x', C.cBlue);
    this.crate(36, 1.2, 32.5); this.crate(37.2, 1.2, 32.5); this.crate(36.6, 2.4, 32.5, 0.9);
  }

  // 遠くの景色（当たり判定なし。霧でうすく見える）
  buildDistant() {
    const far = (x, z, s, col) => {
      for (const dx of [-4, 4]) this.box(x + dx * s, -1, z, 1.2 * s, 26 * s, 1.2 * s, col, { collide: false, ao: false });
      this.box(x, 24 * s, z, 16 * s, 2 * s, 1.6 * s, col, { collide: false, ao: false });
      const g = new THREE.BoxGeometry(30 * s, 1.4 * s, 1.4 * s);
      g.rotateZ(-0.12); g.translate(x + 6 * s, 28 * s, z);
      this.deco(g, col, 'std');
    };
    far(-140, -170, 1.2, 0x8c9aa6);
    far(-60, -200, 1.4, 0x8696a3);
    far(120, -160, 1.1, 0x8c9aa6);
    far(190, 40, 1.3, 0x90a0aa);
    // 向こう岸の低い建物の列
    for (let i = 0; i < 14; i++) {
      const x = -260 + i * 40, h = 8 + ((i * 37) % 17);
      this.box(x, -1, -260, 30, h, 20, 0x7c8b97, { collide: false, ao: false });
    }
  }

  // ---------- まとめてメッシュにする ----------
  finish() {
    this.materials = {
      std: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.55 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
    this.meshes = [];
    for (const k of Object.keys(this.parts)) {
      if (!this.parts[k].length) continue;
      const geo = mergeGeometries(this.parts[k], false);
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, this.materials[k]);
      m.matrixAutoUpdate = false; m.updateMatrix();
      if (k !== 'glow') { m.castShadow = true; m.receiveShadow = true; }
      this.scene.add(m);
      this.meshes.push(m);
      for (const g of this.parts[k]) g.dispose();
    }
    this.parts = null;

    // 海
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(1400, 1400),
      new THREE.MeshStandardMaterial({ color: 0x1d5566, roughness: 0.12, metalness: 0.1 })
    );
    water.rotation.x = -Math.PI / 2; water.position.y = -1.4;
    water.receiveShadow = true;
    this.scene.add(water);
    this.water = water;

    // 地面の高さをはやく調べるための格子（4m ます）
    this.buildGrid();
  }

  buildGrid() {
    const S = 4, N = 34, OFF = -68; // -68..68
    this.gS = S; this.gN = N; this.gOff = OFF;
    this.grid = Array.from({ length: N * N }, () => []);
    const put = (x0, z0, x1, z1, item) => {
      const i0 = Math.max(0, Math.floor((x0 - OFF) / S)), i1 = Math.min(N - 1, Math.floor((x1 - OFF) / S));
      const j0 = Math.max(0, Math.floor((z0 - OFF) / S)), j1 = Math.min(N - 1, Math.floor((z1 - OFF) / S));
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) this.grid[i * N + j].push(item);
    };
    for (const b of this.boxes) put(b.min[0], b.min[2], b.max[0], b.max[2], b);
    for (const c of this.cyls) put(c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r, c);
  }

  // (x,z) のまわり r に入る当たり形の一覧（重複あり得る→Set で）
  near(x, z, r, out) {
    out.length = 0;
    const S = this.gS, N = this.gN, OFF = this.gOff;
    const i0 = Math.max(0, Math.floor((x - r - OFF) / S)), i1 = Math.min(N - 1, Math.floor((x + r - OFF) / S));
    const j0 = Math.max(0, Math.floor((z - r - OFF) / S)), j1 = Math.min(N - 1, Math.floor((z + r - OFF) / S));
    this._mark = (this._mark || 0) + 1;
    const mark = this._mark;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      for (const it of this.grid[i * N + j]) { if (it._m !== mark) { it._m = mark; out.push(it); } }
    }
    return out;
  }

  // (x,z) で、高さ maxY 以下にある一番高い床（半径 r の円が乗るもの）
  groundAt(x, z, maxY, r = 0.25) {
    let best = -50;
    const list = this.near(x, z, r + 0.1, this._tmpList || (this._tmpList = []));
    for (const it of list) {
      let top, hit;
      if (it.min) {
        top = it.max[1];
        if (top > maxY || top <= best) continue;
        hit = x + r > it.min[0] && x - r < it.max[0] && z + r > it.min[2] && z - r < it.max[2];
      } else {
        top = it.y1;
        if (top > maxY || top <= best) continue;
        hit = Math.hypot(x - it.x, z - it.z) < it.r + r;
      }
      if (hit) best = top;
    }
    return best;
  }

  // 円柱（体）を当たり形から押し出す。p は足もと。返り値：押し出したか
  pushOut(p, radius, height, stepY) {
    const list = this.near(p.x, p.z, radius + 0.1, this._tmpList2 || (this._tmpList2 = []));
    let moved = false;
    for (const it of list) {
      if (it.min) {
        if (it.max[1] <= stepY || it.min[1] >= p.y + height) continue;
        const cx = Math.max(it.min[0], Math.min(p.x, it.max[0]));
        const cz = Math.max(it.min[2], Math.min(p.z, it.max[2]));
        let dx = p.x - cx, dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2), push = radius - d;
          p.x += (dx / d) * push; p.z += (dz / d) * push;
        } else {
          // 中心が箱の中：一番近い面へ
          const l = p.x - it.min[0], r = it.max[0] - p.x, b = p.z - it.min[2], f = it.max[2] - p.z;
          const m = Math.min(l, r, b, f);
          if (m === l) p.x = it.min[0] - radius; else if (m === r) p.x = it.max[0] + radius;
          else if (m === b) p.z = it.min[2] - radius; else p.z = it.max[2] + radius;
        }
        moved = true;
      } else {
        if (it.y1 <= stepY || it.y0 >= p.y + height) continue;
        const dx = p.x - it.x, dz = p.z - it.z, d = Math.hypot(dx, dz), min = it.r + radius;
        if (d >= min) continue;
        if (d > 1e-6) { p.x = it.x + (dx / d) * min; p.z = it.z + (dz / d) * min; }
        else p.x = it.x + min;
        moved = true;
      }
    }
    return moved;
  }

  // 頭の上の天井（y0 から y1 へ上がるあいだにぶつかる底）
  ceilingAt(x, z, y0, y1, r) {
    let best = Infinity;
    const list = this.near(x, z, r + 0.1, this._tmpList || (this._tmpList = []));
    for (const it of list) {
      if (!it.min) continue;
      const bot = it.min[1];
      if (bot < y0 - 0.01 || bot > y1 || bot >= best) continue;
      if (x + r > it.min[0] && x - r < it.max[0] && z + r > it.min[2] && z - r < it.max[2]) best = bot;
    }
    return best;
  }

  // 点が当たり形の中にあるか（ドローン用。pad だけ太らせる）
  pushPoint(p, pad) {
    const list = this.near(p.x, p.z, pad + 0.1, this._tmpList3 || (this._tmpList3 = []));
    let hit = false;
    for (const it of list) {
      if (it.min) {
        const x0 = it.min[0] - pad, x1 = it.max[0] + pad, y0 = it.min[1] - pad, y1 = it.max[1] + pad, z0 = it.min[2] - pad, z1 = it.max[2] + pad;
        if (p.x <= x0 || p.x >= x1 || p.y <= y0 || p.y >= y1 || p.z <= z0 || p.z >= z1) continue;
        const dx0 = p.x - x0, dx1 = x1 - p.x, dy0 = p.y - y0, dy1 = y1 - p.y, dz0 = p.z - z0, dz1 = z1 - p.z;
        const m = Math.min(dx0, dx1, dy1, dz0, dz1, dy0 * 3); // 下へは押しにくく
        if (m === dy1) p.y = y1; else if (m === dx0) p.x = x0; else if (m === dx1) p.x = x1;
        else if (m === dz0) p.z = z0; else if (m === dz1) p.z = z1; else p.y = y0;
        hit = true;
      } else {
        if (p.y < it.y0 - pad || p.y > it.y1 + pad) continue;
        const dx = p.x - it.x, dz = p.z - it.z, d = Math.hypot(dx, dz), min = it.r + pad;
        if (d >= min) continue;
        if (it.y1 + pad - p.y < min - d) p.y = it.y1 + pad;
        else if (d > 1e-6) { p.x = it.x + (dx / d) * min; p.z = it.z + (dz / d) * min; }
        hit = true;
      }
    }
    return hit;
  }

  // 光線と島の当たり。返り値 {t, nx,ny,nz} か null。o,d は Vector3（d は長さ1）
  raycast(o, d, maxT) {
    let bestT = maxT, nx = 0, ny = 0, nz = 0, found = false;
    const ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    // 格子を光線にそってなぞる（2D の DDA）
    const S = this.gS, N = this.gN, OFF = this.gOff;
    let gx = Math.floor((ox - OFF) / S), gz = Math.floor((oz - OFF) / S);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tdx = Math.abs(S / (dx || 1e-9)), tdz = Math.abs(S / (dz || 1e-9));
    let tmx = dx !== 0 ? (((gx + (dx > 0 ? 1 : 0)) * S + OFF) - ox) / dx : Infinity;
    let tmz = dz !== 0 ? (((gz + (dz > 0 ? 1 : 0)) * S + OFF) - oz) / dz : Infinity;
    this._mark = (this._mark || 0) + 1;
    const mark = this._mark;
    let tCell = 0;
    for (let iter = 0; iter < 80; iter++) {
      if (gx >= 0 && gx < N && gz >= 0 && gz < N) {
        for (const it of this.grid[gx * N + gz]) {
          if (it._m === mark) continue;
          it._m = mark;
          if (it.min) {
            let t1 = (it.min[0] - ox) * ix, t2 = (it.max[0] - ox) * ix;
            let tmin = Math.min(t1, t2), tmax = Math.max(t1, t2), ax = 0;
            t1 = (it.min[1] - oy) * iy; t2 = (it.max[1] - oy) * iy;
            let a = Math.min(t1, t2), b = Math.max(t1, t2);
            if (a > tmin) { tmin = a; ax = 1; }
            if (b < tmax) tmax = b;
            t1 = (it.min[2] - oz) * iz; t2 = (it.max[2] - oz) * iz;
            a = Math.min(t1, t2); b = Math.max(t1, t2);
            if (a > tmin) { tmin = a; ax = 2; }
            if (b < tmax) tmax = b;
            if (tmax < Math.max(tmin, 0) || tmin < 0 || tmin >= bestT) continue;
            bestT = tmin; found = true;
            nx = ax === 0 ? -Math.sign(dx) : 0; ny = ax === 1 ? -Math.sign(dy) : 0; nz = ax === 2 ? -Math.sign(dz) : 0;
          } else {
            // 縦の円柱：横の円と、上のふた
            const px = ox - it.x, pz = oz - it.z;
            const A = dx * dx + dz * dz, B = 2 * (px * dx + pz * dz), Cc = px * px + pz * pz - it.r * it.r;
            if (A > 1e-9) {
              const disc = B * B - 4 * A * Cc;
              if (disc >= 0) {
                const t = (-B - Math.sqrt(disc)) / (2 * A);
                if (t > 0 && t < bestT) {
                  const y = oy + dy * t;
                  if (y >= it.y0 && y <= it.y1) {
                    bestT = t; found = true;
                    nx = (px + dx * t) / it.r; ny = 0; nz = (pz + dz * t) / it.r;
                  }
                }
              }
            }
            if (dy < 0) {
              const t = (it.y1 - oy) / dy;
              if (t > 0 && t < bestT) {
                const hx = px + dx * t, hz = pz + dz * t;
                if (hx * hx + hz * hz <= it.r * it.r) { bestT = t; found = true; nx = 0; ny = 1; nz = 0; }
              }
            }
          }
        }
      }
      // 次のます（今の当たりより先なら打ち切り）
      if (tmx < tmz) { tCell = tmx; tmx += tdx; gx += stepX; }
      else { tCell = tmz; tmz += tdz; gz += stepZ; }
      if (tCell > bestT || tCell > maxT) break;
      if ((gx < 0 && stepX < 0) || (gx >= N && stepX > 0) || (gz < 0 && stepZ < 0) || (gz >= N && stepZ > 0)) break;
    }
    // 海面
    if (dy < 0) {
      const t = (-1.4 - oy) / dy;
      if (t > 0 && t < bestT) { bestT = t; found = true; nx = 0; ny = 1; nz = 0; }
    }
    return found ? { t: bestT, nx, ny, nz } : null;
  }
}

function shade(hex, k) {
  _c.set(hex);
  const r = Math.min(1, _c.r * k), g = Math.min(1, _c.g * k), b = Math.min(1, _c.b * k);
  return [r, g, b];
}
