// ミッションのロボット：ころころロボ（転がって突っこむ）・たてロボ（青い盾）・ボスのクレーンロボ。どれも機械で、倒すと部品と光になる。
// 形は前が -z 向き。どの敵も Enemies.list に入り、hit() で当たりを受ける。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colored } from './enemies.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const box = (w, h, d, x, y, z, hex, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); g.translate(x, y, z); return colored(g, hex); };
const cyl = (r0, r1, h, x, y, z, hex, ax = 'y', seg = 16) => {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg);
  if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z); return colored(g, hex);
};
const ball = (r, x, y, z, hex, sy = 1) => { const g = new THREE.SphereGeometry(r, 18, 12); g.scale(1, sy, 1); g.translate(x, y, z); return colored(g, hex); };
const join = (list) => mergeGeometries(list, false);
const glowMat = (r, g, b, extra = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false, ...extra });
const bodyMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 });

// 形は1回だけ作って使い回す
let G = null;
function shapes() {
  if (G) return G;
  // ころころロボの車輪：黒いタイヤに黄色いブロック
  const wheel = [];
  const tire = new THREE.TorusGeometry(0.62, 0.24, 12, 28); tire.rotateY(Math.PI / 2); wheel.push(colored(tire, 0x23272d));
  for (let i = 0; i < 12; i++) {
    const g = new THREE.BoxGeometry(0.56, 0.1, 0.17); g.translate(0, 0.85, 0); g.rotateX((i / 12) * TAU);
    wheel.push(colored(g, i % 2 ? 0xffc21e : 0x343a42));
  }
  const hub = [
    ball(0.46, 0, 0, 0, 0xe2562a), cyl(0.2, 0.28, 0.24, 0.42, 0, 0, 0xf2e9d8, 'x'), cyl(0.28, 0.2, 0.24, -0.42, 0, 0, 0xf2e9d8, 'x'),
    // 横からのびた うでの上に、まるい頭（正面からも 目が見える）
    box(0.09, 1.25, 0.16, 0.52, 0.6, 0, 0x4a545f), box(0.09, 1.25, 0.16, -0.52, 0.6, 0, 0x4a545f), box(1.13, 0.1, 0.18, 0, 1.2, 0, 0x4a545f),
    ball(0.34, 0, 1.4, 0, 0xf08a2a, 0.86), cyl(0.36, 0.36, 0.09, 0, 1.36, 0, 0x23272d), cyl(0.19, 0.22, 0.12, 0, 1.4, -0.3, 0x16181c, 'z'), box(0.04, 0.3, 0.04, 0, 1.8, 0.05, 0x23272d),
  ];
  // たてロボ：ずんぐりした箱の体、上に丸い目、砲
  const crab = [
    box(1.15, 0.72, 0.95, 0, 0.98, 0.08, 0x4d6b86), box(1.22, 0.16, 1.02, 0, 1.3, 0.08, 0xf2e9d8), box(0.86, 0.3, 0.12, 0, 0.92, -0.42, 0x1c2229),
    cyl(0.24, 0.3, 0.22, 0, 1.48, 0.15, 0x2a323b), cyl(0.12, 0.15, 0.7, 0, 1.6, -0.2, 0x1c2229, 'z'),
    cyl(0.17, 0.17, 0.12, 0, 1.6, -0.52, 0xff9a26, 'z'), box(0.3, 0.44, 0.24, 0.4, 1.05, 0.66, 0x2a323b), box(0.3, 0.44, 0.24, -0.4, 1.05, 0.66, 0x2a323b),
  ];
  const leg = [box(0.2, 0.5, 0.24, 0, -0.25, 0, 0x2a323b), box(0.36, 0.16, 0.52, 0, -0.54, -0.06, 0xff9a26)];
  // ボス：4本足の台、オレンジの運転室、上にクレーン
  const base = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    base.push(box(0.5, 2.1, 0.5, sx * 1.75, 1.05, sz * 1.15, 0x39424c, sx * 0.14));
    base.push(box(1.1, 0.34, 1.3, sx * 1.95, 0.17, sz * 1.2, 0xffc21e));
    base.push(cyl(0.34, 0.34, 0.7, sx * 1.6, 2.05, sz * 1.15, 0x23272d, 'z'));
  }
  base.push(box(3.7, 0.5, 2.6, 0, 2.2, 0, 0x4a545f));
  for (let i = 0; i < 9; i++) base.push(box(0.41, 0.3, 0.06, -1.65 + i * 0.412, 2.2, -1.32, i % 2 ? 0x1c2026 : 0xffc21e));
  const torso = [
    cyl(1.1, 1.3, 0.4, 0, 0.2, 0, 0x23272d), box(3.1, 1.9, 2.1, 0, 1.3, 0, 0xe8692a), box(3.2, 0.22, 2.2, 0, 2.3, 0, 0xf2e9d8), box(3.2, 0.22, 2.2, 0, 0.45, 0, 0xf2e9d8),
    box(0.7, 0.7, 0.9, 1.75, 1.6, 0, 0x39424c), box(0.7, 0.7, 0.9, -1.75, 1.6, 0, 0x39424c),
    box(2.0, 1.15, 1.6, 0, 3.05, -0.05, 0x46515d), box(2.1, 0.18, 1.7, 0, 3.7, -0.05, 0xffc21e), box(1.6, 0.72, 0.1, 0, 3.05, -0.88, 0x10161c),
    cyl(0.16, 0.16, 1.1, 0.75, 2.9, 1.2, 0x23272d), cyl(0.16, 0.16, 1.1, -0.75, 2.9, 1.2, 0x23272d),
    box(0.18, 1.5, 0.18, 0, 4.4, 0.3, 0xffc21e), box(0.14, 0.14, 2.6, 0, 5.1, -0.5, 0xffc21e), cyl(0.03, 0.03, 0.7, 0, 4.7, -1.7, 0x23272d), box(0.3, 0.22, 0.3, 0, 4.3, -1.7, 0x23272d),
  ];
  const arm = [
    cyl(0.5, 0.5, 0.8, 0, 0, 0, 0x23272d, 'x'), box(0.55, 1.5, 0.6, 0, -0.85, 0, 0xe8692a), cyl(0.38, 0.38, 0.75, 0, -1.65, 0, 0x23272d, 'x'),
    box(0.5, 0.5, 1.5, 0, -1.75, -0.7, 0xffc21e), box(0.8, 0.8, 0.5, 0, -1.75, -1.55, 0x39424c),
    box(0.2, 0.3, 0.9, 0.36, -1.75, -2.1, 0x9aa7b2), box(0.2, 0.3, 0.9, -0.36, -1.75, -2.1, 0x9aa7b2),
  ];
  G = { wheel: join(wheel), hub: join(hub), crab: join(crab), leg: join(leg), base: join(base), torso: join(torso), arm: join(arm) };
  return G;
}

// 共通：光って気づかせる・消す
class Robot {
  constructor(mgr, kind, x, z) {
    this.mgr = mgr; this.kind = kind; this.alive = true; this.flash = 0; this.time = Math.random() * 9;
    this.center = new THREE.Vector3(); this.pos = new THREE.Vector3(x, 0, z); this.vel = new THREE.Vector3();
    this.yaw = 0; this.group = new THREE.Group(); this.group.position.copy(this.pos);
    this.mats = []; this.own = []; this.appear = 0;
    mgr.scene.add(this.group);
  }
  mesh(geo, mat, parent = this.group) {
    const m = new THREE.Mesh(geo, mat); m.castShadow = !mat.transparent && mat.isMeshStandardMaterial; parent.add(m);
    if (!this.mats.includes(mat)) this.mats.push(mat);
    return m;
  }
  mine(geo) { this.own.push(geo); return geo; } // この1体だけの形（消すときに片づける）
  glint(dt) {
    this.flash = Math.max(0, this.flash - dt * 8);
    for (const m of this.mats) if (m.emissive) m.emissive.setRGB(this.flash * 0.9, this.flash * 0.8, this.flash * 0.6);
  }
  face(target, dt, rate) {
    const want = Math.atan2(-(target.x - this.pos.x), -(target.z - this.pos.z));
    const d = wrap(want - this.yaw), m = rate * dt;
    this.yaw += Math.max(-m, Math.min(m, d));
    return Math.abs(d);
  }
  remove() {
    this.mgr.scene.remove(this.group);
    for (const m of this.mats) m.dispose();
    for (const g of this.own) g.dispose();
  }
  hit(amount, at, dir) {
    if (!this.alive) return false;
    this.hp -= amount; this.flash = 1;
    if (this.hp > 0) return false;
    this.alive = false; this.group.visible = false;
    this.mgr.blowUp(this, dir); return true;
  }
}

// ---------- ころころロボ：止まって赤い線 → まっすぐ突進 → 目を回す（このとき2ばい効く） ----------
export class Roller extends Robot {
  constructor(mgr, x, z) {
    super(mgr, 'roller', x, z);
    const S = shapes();
    this.hp = this.maxHp = 60; this.radius = 0.95; this.R = 0.86;
    this.state = 'roll'; this.timer = 1.2 + Math.random() * 1.6; this.side = Math.random() < 0.5 ? 1 : -1;
    this.lean = new THREE.Group(); this.lean.position.y = this.R; this.group.add(this.lean);
    this.wheel = this.mesh(S.wheel, bodyMat(), this.lean);
    this.hub = this.mesh(S.hub, this.wheel.material, this.lean);
    this.eyeMat = glowMat(0.3, 2.4, 3);
    this.eye = this.mesh(this.mine(new THREE.SphereGeometry(0.15, 12, 8)), this.eyeMat, this.lean); this.eye.position.set(0, 1.4, -0.33);
    this.lineMat = glowMat(3, 0.35, 0.2, { transparent: true, opacity: 0.5, depthWrite: false });
    const lg = this.mine(new THREE.PlaneGeometry(1.3, 13)); lg.rotateX(-Math.PI / 2); lg.translate(0, 0.04, -7.2);
    this.line = this.mesh(lg, this.lineMat); this.line.visible = false;
    const sg = this.mine(new THREE.OctahedronGeometry(0.13)); this.stars = new THREE.Group(); this.stars.position.y = 1.9;
    this.starMat = glowMat(3, 2.2, 0.4);
    for (let i = 0; i < 4; i++) { const s = this.mesh(sg, this.starMat, this.stars); s.position.set(Math.cos(i * TAU / 4) * 0.6, 0, Math.sin(i * TAU / 4) * 0.6); }
    this.group.add(this.stars); this.stars.visible = false;
    this.debris = [0x23272d, 0xffc21e, 0xe2562a, 0xf2e9d8].map((h) => new THREE.Color(h));
  }
  hit(amount, at, dir) { return super.hit(this.state === 'dizzy' ? amount * 2 : amount, at, dir); }
  set(state, t) { this.state = state; this.timer = t; }
  update(dt, c) {
    this.time += dt; this.timer -= dt; this.glint(dt);
    const P = c.player.pos, dx = P.x - this.pos.x, dz = P.z - this.pos.z, dist = Math.hypot(dx, dz) || 1;
    let vx = 0, vz = 0, spin = 0;
    if (this.state === 'roll') {
      // まわりこみながら 9m くらいを たもつ
      this.face(P, dt, 5);
      const k = Math.max(-1, Math.min(1, (dist - 9) / 3)), sp = 5 * c.speed;
      vx = (dx / dist * k - dz / dist * this.side * 0.75) * sp; vz = (dz / dist * k + dx / dist * this.side * 0.75) * sp;
      if (this.timer <= 0 && dist < 15) { if (c.take('dash')) { this.set('charge', 0.95 / c.speed); this.mgr.sfx.rev(); } else this.timer = 0.5; }
    } else if (this.state === 'charge') {
      if (this.timer > 0.28) this.face(P, dt, 4); // さいごは向きを決めてしまう：よこへ よけられる
      spin = 22;
      if (Math.random() < 0.5) this.mgr.fx.sparks({ x: this.pos.x, y: 0.1, z: this.pos.z }, { x: Math.sin(this.yaw), y: 0.5, z: Math.cos(this.yaw) }, 2, true);
      if (this.timer <= 0) { this.set('dive', 0.95); this.done = false; this.mgr.sfx.dash(); }
    } else if (this.state === 'dive') {
      const sp = 14.5 * (0.7 + 0.3 * c.speed); vx = -Math.sin(this.yaw) * sp; vz = -Math.cos(this.yaw) * sp;
      if (!this.done && dist < 1.95 && P.y < 1.1) { this.done = true; c.hurt(18, this); this.set('dizzy', 1.5); c.free('dash'); }
      else if (this.timer <= 0) { this.set('dizzy', 1.7); c.free('dash'); }
    } else if (this.timer <= 0) { this.side *= -1; this.set('roll', 2 + Math.random() * 2); }
    this.vel.x += (vx - this.vel.x) * Math.min(1, dt * (this.state === 'dive' ? 14 : 5)); this.vel.z += (vz - this.vel.z) * Math.min(1, dt * (this.state === 'dive' ? 14 : 5));
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const bump = c.keepIn(this.pos, 0.9);
    if (bump && this.state === 'dive') { this.set('dizzy', 2.4); c.free('dash'); this.vel.multiplyScalar(-0.4); this.mgr.sfx.clang(); this.mgr.fx.sparks({ x: this.pos.x, y: 0.9, z: this.pos.z }, { x: 0, y: 1, z: 0 }, 14, true); }
    else if (bump) this.side *= -1;
    // 見た目：進んだぶん回る、曲がるほうへ かたむく、目を回すと よこ倒し
    const fwd = -(this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw)), side = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw);
    this.wheel.rotation.x -= (fwd / this.R + spin + Math.abs(side) * 0.7) * dt;
    const diz = this.state === 'dizzy', tz = diz ? 1.15 : -side * 0.07;
    this.lean.rotation.z += (tz - this.lean.rotation.z) * Math.min(1, dt * 7);
    this.lean.position.y = this.R - Math.abs(Math.sin(this.lean.rotation.z)) * 0.3;
    this.stars.visible = diz; this.stars.rotation.y += dt * 5;
    this.line.visible = this.state === 'charge'; this.lineMat.opacity = 0.35 + Math.sin(this.time * 18) * 0.15;
    if (this.state === 'charge' || this.state === 'dive') this.eyeMat.color.setRGB(5, 0.5, 0.3); else if (diz) this.eyeMat.color.setRGB(2.4, 2, 0.5); else this.eyeMat.color.setRGB(0.3, 2.4, 3);
    this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    this.center.set(this.pos.x, this.lean.position.y + (diz ? 0 : 0.2), this.pos.z);
  }
}

// ---------- たてロボ：盾を前に ゆっくり近づき、盾を上げて オレンジの玉を撃つ（そのすきに当てる）。盾は 撃ちつづけると われる ----------
export class ShieldBot extends Robot {
  constructor(mgr, x, z) {
    super(mgr, 'shield', x, z);
    const S = shapes();
    this.hp = this.maxHp = 70; this.sp = this.maxSp = 84; this.radius = 0.86;
    this.state = 'walk'; this.timer = 2.2 + Math.random() * 1.5; this.up = 0; this.step = 0; this.side = Math.random() < 0.5 ? 1 : -1;
    this.body = this.mesh(S.crab, bodyMat());
    this.legs = [-1, 1].map((s) => { const l = this.mesh(S.leg, this.body.material); l.position.set(s * 0.42, 0.64, 0.08); return l; });
    this.eyeMat = glowMat(0.3, 2.4, 3);
    this.eye = this.mesh(this.mine(new THREE.BoxGeometry(0.6, 0.12, 0.06)), this.eyeMat); this.eye.position.set(0, 0.95, -0.49);
    this.muz = this.mesh(this.mine(new THREE.SphereGeometry(0.2, 12, 8)), glowMat(4, 1.6, 0.3)); this.muz.position.set(0, 1.6, -0.68); this.muz.scale.setScalar(0.01);
    this.plate = new THREE.Group(); this.group.add(this.plate);
    this.shMat = glowMat(0.25, 1.1, 2.2, { transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
    const pg = this.mine(new THREE.CylinderGeometry(1.15, 1.15, 0.05, 6)); pg.rotateX(Math.PI / 2); pg.scale(1, 0.98, 1); this.mesh(pg, this.shMat, this.plate);
    this.rimMat = glowMat(0.6, 2.6, 3.6);
    const rg = this.mine(new THREE.TorusGeometry(1.12, 0.05, 6, 6)); rg.rotateZ(Math.PI / 2); this.mesh(rg, this.rimMat, this.plate);
    this.plate.position.set(0, 1.1, -0.95);
    this.debris = [0x4d6b86, 0xf2e9d8, 0xff9a26, 0x2a323b].map((h) => new THREE.Color(h));
  }
  // 正面から 盾が下りているときに当たると はじく
  blocks(dir) { return this.sp > 0 && this.up < 0.5 && -(dir.x * Math.sin(this.yaw) + dir.z * Math.cos(this.yaw)) < -0.35; }
  hit(amount, at, dir, opt) {
    if (this.alive && this.blocks(dir)) {
      this.sp -= opt && opt.beam ? 200 : amount;
      this.shFlash = 1; this.blocked = !(opt && opt.beam);
      this.mgr.fx.sparks(at, { x: -dir.x, y: -dir.y + 0.3, z: -dir.z }, 6, false);
      if (this.sp <= 0) {
        this.plate.visible = false; this.mgr.sfx.shatter();
        this.plate.getWorldPosition(_a); this.mgr.fx.burst(_a, SHARD, 14, 5, 0.22); this.mgr.fx.flash(_a, { r: 0.4, g: 0.9, b: 1 }, 3, 0.2);
        this.set('stun', 1.3);
      } else this.mgr.sfx.ping();
      if (this.blocked) return false; // ビームは つきぬける
    } else this.blocked = false;
    return super.hit(amount, at, dir);
  }
  set(s, t) { this.state = s; this.timer = t; }
  update(dt, c) {
    this.time += dt; this.timer -= dt; this.glint(dt);
    this.shFlash = Math.max(0, (this.shFlash || 0) - dt * 6);
    const P = c.player.pos, dx = P.x - this.pos.x, dz = P.z - this.pos.z, dist = Math.hypot(dx, dz) || 1;
    let vx = 0, vz = 0, open = 0;
    const slow = this.state === 'stun' ? 0 : 1;
    const off = this.face(P, dt, 0.95 * slow);
    if (this.state === 'walk') {
      const k = Math.max(-0.6, Math.min(1, (dist - 10) / 2)), s = 2.1 * c.speed;
      vx = (dx / dist * k - dz / dist * this.side * 0.35) * s; vz = (dz / dist * k + dx / dist * this.side * 0.35) * s;
      if (this.timer <= 0 && off < 0.4) { this.set('charge', 1.1 / c.speed); this.mgr.sfx.power(); }
    } else if (this.state === 'charge') {
      open = 1;
      if (this.timer <= 0) {
        this.muz.getWorldPosition(_a); _b.set(P.x, P.y + 1.2, P.z).sub(_a).normalize();
        c.orb(_a, _b); this.set('open', 1.0);
      }
    } else if (this.state === 'open') { open = 1; if (this.timer <= 0) { this.side *= -1; this.set('walk', 2.4 + Math.random() * 1.6); } }
    else if (this.timer <= 0) this.set('walk', 1.2);
    this.vel.x += (vx - this.vel.x) * Math.min(1, dt * 5); this.vel.z += (vz - this.vel.z) * Math.min(1, dt * 5);
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    if (c.keepIn(this.pos, 0.9)) this.side *= -1;
    this.up += (open - this.up) * Math.min(1, dt * 7);
    this.plate.position.y = 1.1 + this.up * 1.55; this.plate.position.z = -0.95 + this.up * 0.75; this.plate.rotation.x = this.up * 1.15;
    const left = this.sp / this.maxSp;
    this.shMat.color.setRGB(0.25 + this.shFlash * 2 + (1 - left) * 1.2, 1.1 * left + this.shFlash * 2, 2.2 * left + 0.2 + this.shFlash * 2);
    this.muz.scale.setScalar(this.state === 'charge' ? 0.3 + (1 - Math.max(0, this.timer)) * 1.1 : 0.01);
    this.eyeMat.color.setRGB(...(this.state === 'charge' ? [5, 1.6, 0.3] : [0.3, 2.4, 3]));
    const sp = Math.hypot(this.vel.x, this.vel.z); this.step += dt * sp * 3.4;
    this.legs.forEach((l, i) => { const a = this.step + i * Math.PI; l.rotation.x = Math.sin(a) * 0.45 * Math.min(1, sp); l.position.y = 0.64 + Math.max(0, Math.cos(a)) * 0.1 * Math.min(1, sp); });
    this.body.rotation.z = Math.sin(this.step) * 0.04 + (this.state === 'stun' ? Math.sin(this.time * 24) * 0.06 : 0);
    this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    this.center.set(this.pos.x, 1.08, this.pos.z);
  }
}
const SHARD = [new THREE.Color(0x46d8ff), new THREE.Color(0x9fe9ff), new THREE.Color(0x2f8cc4)];

// ---------- 撃ちおとせる オレンジの玉 ----------
export class Orb extends Robot {
  constructor(mgr) {
    super(mgr, 'orb', 0, 0);
    this.radius = 0.5; this.small = true; this.alive = false; this.dir = new THREE.Vector3();
    this.mesh(this.mine(new THREE.SphereGeometry(0.26, 14, 10)), glowMat(4, 1.5, 0.3));
    this.ring = this.mesh(this.mine(new THREE.TorusGeometry(0.42, 0.035, 6, 20)), glowMat(3, 0.8, 0.2));
    this.group.visible = false;
  }
  fire(from, dir, speed) { this.alive = true; this.hp = 1; this.life = 5; this.pos.copy(from); this.center.copy(from); this.dir.copy(dir); this.speed = speed; this.group.visible = true; }
  hit() { if (!this.alive) return false; this.off(); this.mgr.sfx.pop(); return true; }
  off() { this.alive = false; this.group.visible = false; this.mgr.fx.flash(this.pos, { r: 1, g: 0.6, b: 0.2 }, 1.6, 0.2); this.mgr.fx.sparks(this.pos, { x: 0, y: 0.4, z: 0 }, 10, true); }
  update(dt, c) {
    if (!this.alive) return;
    this.life -= dt; this.pos.addScaledVector(this.dir, this.speed * dt); this.center.copy(this.pos);
    this.ring.rotation.x += dt * 6; this.ring.rotation.y += dt * 4; this.group.position.copy(this.pos);
    const P = c.player; _a.set(P.pos.x, P.pos.y + P.height * 0.6, P.pos.z);
    if (_a.distanceTo(this.pos) < 0.95) { this.off(); c.hurt(12, this); } else if (this.life <= 0 || this.pos.y < 0.1) this.off();
  }
}

// ---------- ボス：クレーンロボ。黄色く光る弱点が3つ。両うで → むね の順にねらう ----------
export class Boss extends Robot {
  constructor(mgr, x, z, hpMul) {
    super(mgr, 'boss', x, z);
    const S = shapes();
    this.group.scale.setScalar(1.28);
    this.yaw = Math.PI; this.state = 'enter'; this.timer = 2.2; this.radius = 2.1; this.noAim = true; this.phase = 0; this.turnIdx = 0;
    const m = bodyMat(); this.m = m;
    this.base = this.mesh(S.base, m);
    this.top = new THREE.Group(); this.top.position.y = 2.45; this.group.add(this.top);
    this.torso = this.mesh(S.torso, m, this.top);
    this.eyeMat = glowMat(0.3, 2.4, 3);
    const eg = this.mine(new THREE.SphereGeometry(0.24, 16, 10));
    this.eyes = [-0.42, 0.42].map((ex) => { const e = this.mesh(eg, this.eyeMat, this.top); e.position.set(ex, 3.05, -0.92); return e; });
    this.arms = [-1, 1].map((s) => { const a = this.mesh(S.arm, m, this.top); a.position.set(s * 2.35, 1.6, 0); return a; });
    const wg = this.mine(new THREE.IcosahedronGeometry(0.5, 1)), rg = this.mine(new THREE.TorusGeometry(0.72, 0.07, 8, 24));
    const hp = [700, 700, 1000];
    this.weak = [0, 1, 2].map((i) => {
      const g = new THREE.Group(), mat = glowMat(4, 2.6, 0.3);
      this.mesh(wg, mat, g); const ring = this.mesh(rg, mat, g);
      if (i < 2) { g.position.set(0, 0.1, -0.62); this.arms[i].add(g); } else { g.position.set(0, 1.35, -1.12); this.top.add(g); }
      const w = { kind: 'weak', boss: this, i, alive: true, hp: Math.round(hp[i] * hpMul), maxHp: Math.round(hp[i] * hpMul), radius: i < 2 ? 1.05 : 1.15, center: new THREE.Vector3(), g, ring, mat, noAim: i === 2, flash: 0 };
      w.hit = (n, at, dir) => this.hitWeak(w, n, at, dir);
      return w;
    });
    // むねの ふた：うでが 2本とれると ひらく
    this.doors = [-1, 1].map((s) => { const d = this.mesh(this.mine(box(0.85, 1.5, 0.16, 0, 0, 0, 0x5b6670)), m, this.top); d.position.set(s * 0.43, 1.35, -1.72); return d; });
    this.debris = [0xe8692a, 0xffc21e, 0x39424c, 0xf2e9d8].map((h) => new THREE.Color(h));
    this.place();
  }
  get hpLeft() { return this.weak.map((w) => Math.max(0, w.hp / w.maxHp)); }
  // 弱点いがい：カンとはねるだけ
  hit(n, at, dir) { this.mgr.sfx.ping(); this.mgr.fx.sparks(at, { x: -dir.x, y: 0.4, z: -dir.z }, 4, false); this.blocked = true; this.plinks = (this.plinks || 0) + 1; return false; }
  hitWeak(w, n, at, dir) {
    if (!w.alive || w.noAim || this.state === 'enter') return false;
    w.hp -= n; w.flash = 1; this.flash = 0.5;
    if (w.hp > 0) return false;
    w.alive = false; w.g.visible = false;
    this.phase++; this.mgr.fx.flash(w.center, { r: 1, g: 0.8, b: 0.3 }, 6, 0.35); this.mgr.fx.burst(w.center, this.debris, 26, 9, 0.34); this.mgr.fx.glow(w.center, { r: 1, g: 0.8, b: 0.3 }, 26, 1.6);
    if (w.i < 2) this.arms[w.i].visible = false;
    if (this.phase === 2) { this.weak[2].noAim = false; }
    if (this.phase >= 3) { this.alive = false; this.set('fall', 2.4); this.mgr.onBossDown && this.mgr.onBossDown(this); }
    else { this.set('stun', 2.2); this.mgr.onBossBreak && this.mgr.onBossBreak(this, this.phase); }
    this.mgr.sfx.bigBreak();
    return true;
  }
  set(s, t) { this.state = s; this.timer = t; }
  place() {
    this.group.position.copy(this.pos); this.group.rotation.y = this.yaw; this.group.updateMatrixWorld(true);
    this.center.set(this.pos.x, this.group.position.y + 4.6, this.pos.z);
    for (const w of this.weak) w.g.getWorldPosition(w.center);
  }
  update(dt, c) {
    this.time += dt; this.timer -= dt; this.glint(dt);
    const P = c.player.pos, t = this.time;
    let armX = [0, 0], crouch = 0, tilt = 0;
    if (this.state === 'enter') { // 空から おりてくる
      const k = Math.max(0, this.timer - 0.5) / 1.7; this.pos.y = 26 * k * k; this.face(P, dt, 9);
      if (!this.landed && this.timer <= 0.5) { this.landed = true; this.pos.y = 0; c.shake(1); this.mgr.sfx.stomp(); dust(this.mgr.fx, this.pos, 4); }
      crouch = this.landed ? this.timer : 0;
      if (this.timer <= 0) this.set('idle', 0.8);
    } else if (this.state === 'fall') {
      // さいごは部品が光になって 空へ
      crouch = Math.min(1, (2.4 - this.timer) / 2) * 1.6; tilt = (2.4 - this.timer) * 0.12;
      if (Math.random() < dt * 16) { _a.set(this.pos.x + (Math.random() - 0.5) * 4, 0.6 + Math.random() * 5.5, this.pos.z + (Math.random() - 0.5) * 3); this.mgr.fx.flash(_a, { r: 1, g: 0.7, b: 0.3 }, 3, 0.25); this.mgr.fx.burst(_a, this.debris, 5, 7, 0.3); this.mgr.fx.glow(_a, { r: 0.6, g: 0.95, b: 1 }, 6, 1.4); this.mgr.sfx.crackle(); }
      if (this.timer <= 0 && this.group.visible) {
        this.group.visible = false;
        for (const y of [1.2, 3, 5]) { _a.set(this.pos.x, y, this.pos.z); this.mgr.fx.burst(_a, this.debris, 26, 11, 0.4); this.mgr.fx.glow(_a, { r: 1, g: 0.85, b: 0.4 }, 30, 3.5); this.mgr.fx.flash(_a, { r: 1, g: 0.9, b: 0.6 }, 9, 0.4); }
        this.mgr.sfx.bigBreak(); this.gone = true;
      }
    } else {
      const s = c.speed * (1 + this.phase * 0.12);
      this.face(P, dt, 0.8 * s);
      if (this.state === 'stun') { crouch = 0.7; tilt = Math.sin(t * 18) * 0.03; if (this.timer <= 0) this.set('idle', 0.6); }
      else if (this.state === 'idle') {
        // ゆっくり よこへ歩く
        const tx = c.mid + Math.sin(t * 0.35) * 7; this.pos.x += Math.max(-1.3, Math.min(1.3, tx - this.pos.x)) * dt;
        crouch = Math.abs(Math.sin(t * 2.4)) * 0.12;
        if (this.timer <= 0) {
          const seq = this.phase === 0 ? ['stomp', 'orbs'] : ['stomp', 'orbs', 'call', 'orbs'];
          const a = seq[this.turnIdx++ % seq.length];
          if (a === 'call' && c.drones() >= 3) this.set('orbs', 1.1 / s);
          else this.set(a, (a === 'stomp' ? 1.35 : 1.1) / s);
          this.full = this.timer; this.mgr.sfx[this.state === 'stomp' ? 'warn' : 'power'](); c.tell(this.state, this.full);
        }
      } else if (this.state === 'stomp') {
        const k = 1 - this.timer / this.full; armX = [-2.4 * Math.min(1, k * 1.6), -2.4 * Math.min(1, k * 1.6)]; crouch = -0.5 * k;
        if (this.timer <= 0) { c.wave(this.pos.x, this.pos.z); c.shake(0.7); this.mgr.sfx.stomp(); dust(this.mgr.fx, this.pos, 3.4); this.set('rest', 0.9); }
      } else if (this.state === 'orbs') {
        armX = [-1.2, -1.2];
        if (this.timer <= 0) {
          const n = this.phase === 0 ? 3 : 5;
          _c.set(this.pos.x, 5.4, this.pos.z); const yaw = Math.atan2(-(P.x - _c.x), -(P.z - _c.z));
          _c.x -= Math.sin(yaw) * 1.9; _c.z -= Math.cos(yaw) * 1.9;
          const flat = Math.hypot(P.x - _c.x, P.z - _c.z) || 1, dy = (P.y + 1.1 - _c.y) / flat;
          for (let i = 0; i < n; i++) { const a = yaw + (i - (n - 1) / 2) * 0.24; _b.set(-Math.sin(a), dy, -Math.cos(a)).normalize(); c.orb(_c, _b); }
          this.set('rest', 1);
        }
      } else if (this.state === 'call') { tilt = Math.sin(t * 9) * 0.03; if (this.timer <= 0) { c.call(this.pos.x, this.pos.z); this.set('rest', 1); } }
      else if (this.timer <= 0) this.set('idle', (this.phase === 2 ? 1.1 : 1.7) / s);
      c.keepIn(this.pos, 2.6);
    }
    const ease = Math.min(1, dt * 8);
    this.arms.forEach((a, i) => { a.rotation.x += (armX[i] + Math.sin(t * 1.6 + i) * 0.06 - a.rotation.x) * ease; });
    this.top.position.y += (2.45 - crouch * 0.6 - this.top.position.y) * ease; this.top.rotation.z += (tilt - this.top.rotation.z) * ease;
    const open = this.phase >= 2 ? 1 : 0;
    this.doors.forEach((d, i) => { const s = i ? 1 : -1; d.position.x += (s * (0.43 + open * 0.85) - d.position.x) * Math.min(1, dt * 4); });
    const angry = this.state === 'stomp' || this.state === 'orbs' || this.state === 'call';
    this.eyeMat.color.setRGB(...(this.state === 'fall' ? [0.1, 0.2, 0.3] : angry ? [5, 0.6, 0.3] : [0.3, 2.4, 3]));
    for (const w of this.weak) {
      w.flash = Math.max(0, w.flash - dt * 8); w.ring.rotation.z += dt * 2;
      const p = 1 + Math.sin(t * 6) * 0.07 + w.flash * 0.18; w.g.scale.setScalar(p);
      w.mat.color.setRGB(3.4 + w.flash * 4, 2.2 * (w.hp / w.maxHp * 0.7 + 0.3) + w.flash * 4, 0.3 + w.flash * 4);
    }
    this.place();
  }
}
function dust(fx, p, r) {
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; fx.emit({ x: p.x + Math.cos(a) * r * 0.6, y: 0.3, z: p.z + Math.sin(a) * r * 0.6, vx: Math.cos(a) * 6, vy: 1.4, vz: Math.sin(a) * 6, r: 0.8, g: 0.75, b: 0.65, i: 0.4, w: 1.1, life: 0.7, drag: 3, kind: 1 }); }
}
