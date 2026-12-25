// 敵：的（動かない・左右に動く）と スウォーマー（小型ドローンの群れ）。どちらも機械。倒すと部品が飛び散って光になって消える。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const _col = new THREE.Color();

export function colored(geo, hex) {
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  if (geo.index) geo = geo.toNonIndexed(); // 形の種類で index の有り無しがちがうので、そろえる
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

// ---- 形 ----
function droneGeometry() {
  const parts = [];
  const body = new THREE.IcosahedronGeometry(0.3, 1); body.scale(1, 0.62, 1.15);
  parts.push(colored(body, 0x3a4048));
  const shell = new THREE.CylinderGeometry(0.33, 0.36, 0.12, 12); shell.translate(0, 0.02, 0);
  parts.push(colored(shell, 0xe2762a));
  const top = new THREE.CylinderGeometry(0.1, 0.16, 0.12, 8); top.translate(0, 0.2, 0);
  parts.push(colored(top, 0x2a2e34));
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const arm = new THREE.BoxGeometry(0.5, 0.05, 0.07); arm.translate(0.42, 0.04, 0); arm.rotateY(a);
    parts.push(colored(arm, 0x2a2e34));
    const motor = new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8); motor.translate(0.66, 0.06, 0); motor.rotateY(a);
    parts.push(colored(motor, 0x16181c));
    const rotor = new THREE.CylinderGeometry(0.2, 0.2, 0.012, 14); rotor.translate(0.66, 0.12, 0); rotor.rotateY(a);
    parts.push(colored(rotor, 0x8a939c));
  }
  // 下のアンテナと前のカメラのわく
  const ant = new THREE.BoxGeometry(0.02, 0.2, 0.02); ant.translate(0, -0.25, 0.1);
  parts.push(colored(ant, 0x16181c));
  const visor = new THREE.CylinderGeometry(0.1, 0.12, 0.08, 10); visor.rotateX(Math.PI / 2); visor.translate(0, -0.02, -0.33);
  parts.push(colored(visor, 0x16181c));
  return mergeGeometries(parts, false);
}

function targetGeometry() {
  const parts = [];
  const plate = (r, hex, z) => { const g = new THREE.CylinderGeometry(r, r, 0.05, 28); g.rotateX(Math.PI / 2); g.translate(0, 1.45, z); parts.push(colored(g, hex)); };
  plate(0.62, 0xe8e6de, 0);
  plate(0.48, 0xd23a2a, -0.012);
  plate(0.34, 0xe8e6de, -0.024);
  plate(0.18, 0xd23a2a, -0.036);
  // 裏の機械と柱
  const box = new THREE.BoxGeometry(0.5, 0.4, 0.25); box.translate(0, 1.45, 0.16); parts.push(colored(box, 0x3b434b));
  const post = new THREE.BoxGeometry(0.12, 0.85, 0.12); post.translate(0, 0.6, 0.16); parts.push(colored(post, 0x5b6670));
  const foot = new THREE.BoxGeometry(0.9, 0.18, 0.7); foot.translate(0, 0.09, 0.16); parts.push(colored(foot, 0x2e3439));
  return mergeGeometries(parts, false);
}

export class Enemies {
  constructor(scene, world, fx, sfx) {
    this.scene = scene; this.world = world; this.fx = fx; this.sfx = sfx;
    this.list = [];       // 当たり判定する全部の敵
    this.onKill = null;
    this.onPlayerHit = null;

    // 的の形（1つ1つ別のメッシュ：数が少ないので）
    this.targetGeo = targetGeometry();
    this.targetMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 });
    this.targets = [];

    // ドローン：本体と目（光る）をそれぞれ InstancedMesh に
    this.MAXD = 24;
    this.droneMesh = new THREE.InstancedMesh(droneGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.45 }), this.MAXD);
    this.droneMesh.castShadow = true;
    this.droneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.droneMesh.frustumCulled = false;
    const eyeG = new THREE.SphereGeometry(0.075, 10, 8); eyeG.translate(0, -0.02, -0.37);
    const ringG = new THREE.TorusGeometry(0.34, 0.018, 6, 24); ringG.rotateX(Math.PI / 2); ringG.translate(0, 0.02, 0);
    if (eyeG.attributes.uv) eyeG.deleteAttribute('uv');
    if (ringG.attributes.uv) ringG.deleteAttribute('uv');
    this.eyeMesh = new THREE.InstancedMesh(mergeGeometries([eyeG, ringG], false), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), this.MAXD);
    this.eyeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.eyeMesh.frustumCulled = false;
    for (let i = 0; i < this.MAXD; i++) { this.droneMesh.setColorAt(i, _col.setRGB(1, 1, 1)); this.eyeMesh.setColorAt(i, _col.setRGB(0, 2, 3)); }
    scene.add(this.droneMesh, this.eyeMesh);
    this.drones = [];
    this.debrisDrone = [new THREE.Color(0x3a4048), new THREE.Color(0xe2762a), new THREE.Color(0x8a939c), new THREE.Color(0x16181c)];
    this.debrisTarget = [new THREE.Color(0xe8e6de), new THREE.Color(0xd23a2a), new THREE.Color(0x3b434b)];
    this.time = 0;
    this.divers = 0;
    this.robots = [];     // ミッションの敵（robots.js）
    this.droneSpeed = 1;
  }

  get alive() { let n = 0; for (const e of this.list) if (e.alive) n++; return n; }
  get total() { return this.list.length; }

  // 最初から並べなおす
  reset() {
    this.clearAll();
    for (const spot of this.world.targetSpots) {
      const mesh = new THREE.Mesh(this.targetGeo, this.targetMat.clone());
      mesh.castShadow = true;
      mesh.position.copy(spot.pos);
      mesh.rotation.y = spot.facing;
      this.scene.add(mesh);
      // 的の面の中心（前は -z 向き）
      const t = {
        kind: 'target', alive: true, hp: 60, maxHp: 60, mesh, spot, radius: 0.62, flash: 0, wobble: 0,
        center: new THREE.Vector3(), base: spot.pos.clone(), phase: Math.random() * 6,
      };
      this.updateTargetCenter(t);
      this.targets.push(t); this.list.push(t);
    }
    let idx = 0;
    this.world.swarmHomes.forEach((home, gi) => {
      for (let k = 0; k < 6; k++) {
        const d = {
          kind: 'drone', alive: true, hp: 30, maxHp: 30, radius: 0.5, idx: idx++, group: gi,
          pos: new THREE.Vector3(home.x + (Math.random() - 0.5) * 6, home.y + (Math.random() - 0.5) * 2, home.z + (Math.random() - 0.5) * 6),
          vel: new THREE.Vector3(), home: home.clone(), center: new THREE.Vector3(),
          state: 'idle', timer: 2 + Math.random() * 3, phase: Math.random() * Math.PI * 2, orbitR: 6 + Math.random() * 4,
          height: 2.2 + Math.random() * 2.5, flash: 0, yaw: 0, bank: 0, pitch: 0, diveDir: new THREE.Vector3(), hitDone: false,
        };
        d.center.copy(d.pos);
        this.drones.push(d); this.list.push(d);
      }
    });
    this.divers = 0;
    this.groupAwake = this.world.swarmHomes.map(() => false);
    this.writeDrones();
  }

  // ぜんぶ片づける（ミッションは からの島から始める）
  clearAll() {
    for (const t of this.targets) { this.scene.remove(t.mesh); t.mesh.material.dispose(); }
    for (const r of this.robots) r.remove();
    this.targets = []; this.drones = []; this.list = []; this.robots = [];
    this.divers = 0; this.droneSpeed = 1;
    this.groupAwake = this.world.swarmHomes.map(() => true);
    this.writeDrones();
  }
  // ミッション用：ドローンを1体 出す（はじめから 気づいている）
  addDrone(x, y, z) {
    this.drones = this.drones.filter((d) => d.alive); this.sweep();
    if (this.drones.length >= this.MAXD) return null;
    const pos = new THREE.Vector3(x, y, z);
    const d = {
      kind: 'drone', alive: true, hp: 30, maxHp: 30, radius: 0.5, group: 0, pos, vel: new THREE.Vector3(0, 2, 0), home: pos.clone(), center: pos.clone(),
      state: 'chase', timer: 2 + Math.random() * 3, phase: Math.random() * Math.PI * 2, orbitR: 6 + Math.random() * 4,
      height: 1.8 + Math.random() * 2, flash: 0, yaw: 0, bank: 0, pitch: 0, diveDir: new THREE.Vector3(), hitDone: false,
    };
    this.drones.push(d); this.list.push(d);
    return d;
  }
  addRobot(r) { this.robots.push(r); this.list.push(r); return r; }
  // たおれた敵を 一覧から はずす（玉は くり返し使うので のこす）
  sweep() {
    this.robots = this.robots.filter((r) => { if (r.alive || r.small || r.kind === 'boss') return true; r.remove(); return false; });
    this.list = this.list.filter((e) => e.alive || e.small);
  }
  // ミッションの敵が こわれたとき
  blowUp(e, dir) {
    const p = e.center;
    this.fx.burst(p, e.debris, 22, 7, 0.2);
    this.fx.flash(p, { r: 1, g: 0.7, b: 0.35 }, 3.4, 0.2); this.fx.flash(p, { r: 0.5, g: 0.9, b: 1 }, 2, 0.35);
    this.fx.sparks(p, { x: -dir.x * 0.3, y: 0.6, z: -dir.z * 0.3 }, 22, true); this.fx.glow(p, { r: 0.6, g: 0.95, b: 1 }, 12, 1.1);
    if (this.sfx) this.sfx.kill(false);
    if (this.onKill) this.onKill(e);
  }

  updateTargetCenter(t) {
    // 板は 1.45m の高さ、少し前（-z）
    _v.set(0, 1.45, -0.02).applyEuler(t.mesh.rotation);
    t.center.copy(t.mesh.position).add(_v);
  }

  // 光線と敵（球として）。返り値 {enemy, t} か null
  raycast(o, d, maxT, skip) {
    let best = null, bestT = maxT;
    for (const e of this.list) {
      if (!e.alive || (skip && skip.includes(e))) continue;
      const c = e.center;
      const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
      const b = ox * d.x + oy * d.y + oz * d.z;
      const cc = ox * ox + oy * oy + oz * oz - e.radius * e.radius;
      const disc = b * b - cc;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < bestT) { bestT = t; best = e; }
    }
    return best ? { enemy: best, t: bestT } : null;
  }

  damage(e, amount, hitPos, dir, opt) {
    if (!e.alive) return false;
    if (e.hit) return e.hit(amount, hitPos, dir, opt);
    e.hp -= amount;
    e.flash = 1;
    if (e.kind === 'drone') {
      // 撃たれたら群れ全体が気づく。少し押し返す
      this.groupAwake[e.group] = true;
      e.vel.addScaledVector(dir, 2.5);
      if (e.state === 'idle') e.state = 'chase';
    } else {
      e.wobble = 1;
    }
    if (e.hp <= 0) { this.kill(e, dir); return true; }
    return false;
  }

  kill(e, dir) {
    e.alive = false;
    const pos = e.center;
    if (e.kind === 'drone') {
      if (e.state === 'dive' || e.state === 'charge') this.divers = Math.max(0, this.divers - 1);
      this.fx.burst(pos, this.debrisDrone, 14, 6.5, 0.13);
      this.fx.flash(pos, { r: 0.6, g: 0.9, b: 1 }, 2.6, 0.16);
      this.fx.flash(pos, { r: 1, g: 0.6, b: 0.3 }, 1.4, 0.3);
      this.fx.sparks(pos, { x: dir.x * -0.3, y: 0.5, z: dir.z * -0.3 }, 18, true);
      this.fx.glow(pos, { r: 0.5, g: 0.9, b: 1 }, 6, 0.6);
    } else {
      this.fx.burst(pos, this.debrisTarget, 16, 5, 0.18);
      this.fx.flash(pos, { r: 1, g: 0.85, b: 0.6 }, 2.4, 0.16);
      this.fx.sparks(pos, { x: -dir.x, y: 0.4, z: -dir.z }, 14, true);
      this.fx.glow(pos, { r: 1, g: 0.8, b: 0.5 }, 6, 0.6);
      // 的はまるごと部品になって飛ぶので、元の形は消す
      e.mesh.visible = false;
    }
    if (this.sfx) this.sfx.kill(e.kind === 'drone');
    if (this.onKill) this.onKill(e);
  }

  update(dt, player) {
    this.time += dt;
    // ---- 的 ----
    for (const t of this.targets) {
      if (!t.alive) continue;
      if (t.spot.move) {
        const mv = t.spot.move;
        const off = Math.sin(this.time * mv.speed * Math.PI + t.phase) * mv.amp;
        t.mesh.position.copy(t.base);
        if (mv.axis === 'z') t.mesh.position.z += off; else t.mesh.position.x += off;
      }
      if (t.wobble > 0) { t.wobble = Math.max(0, t.wobble - dt * 3); t.mesh.rotation.x = Math.sin(t.wobble * 20) * 0.12 * t.wobble; }
      this.updateTargetCenter(t);
      if (t.flash > 0) { t.flash = Math.max(0, t.flash - dt * 7); t.mesh.material.emissive.setRGB(t.flash * 0.9, t.flash * 0.5, t.flash * 0.2); }
    }

    // ---- ドローン ----
    const W = this.world;
    const eye = player.eyePos;
    const chest = _v2.set(player.pos.x, player.pos.y + player.height * 0.7, player.pos.z);
    // 群れが気づくか
    this.world.swarmHomes.forEach((h, gi) => {
      if (this.groupAwake[gi]) return;
      const dist = h.distanceTo(eye);
      if (dist < 30) this.groupAwake[gi] = true;
    });
    const DS = this.droneSpeed;
    for (const d of this.drones) {
      if (!d.alive) continue;
      d.flash = Math.max(0, d.flash - dt * 8);
      const awake = this.groupAwake[d.group];
      const toP = _v.subVectors(chest, d.pos);
      const distP = toP.length();
      let ax = 0, ay = 0, az = 0;
      let maxSpeed = 7;
      if (!awake || d.state === 'idle') {
        // 巣のまわりをゆっくり回る
        const a = this.time * 0.5 + d.phase;
        const tx = d.home.x + Math.cos(a) * 4, tz = d.home.z + Math.sin(a) * 4, ty = d.home.y + Math.sin(a * 2.3) * 0.8;
        ax = (tx - d.pos.x) * 1.2; ay = (ty - d.pos.y) * 1.5; az = (tz - d.pos.z) * 1.2;
        maxSpeed = 3;
        if (awake) d.state = 'chase';
      } else if (d.state === 'chase' || d.state === 'retreat') {
        // プレイヤーのまわりを回りながら、ときどき突っこむ
        const a = this.time * 0.7 + d.phase;
        const r = d.state === 'retreat' ? d.orbitR + 5 : d.orbitR;
        const tx = player.pos.x + Math.cos(a) * r, tz = player.pos.z + Math.sin(a) * r;
        const ty = player.pos.y + d.height + Math.sin(a * 1.7) * 0.8;
        ax = (tx - d.pos.x) * 1.6; ay = (ty - d.pos.y) * 2.0; az = (tz - d.pos.z) * 1.6;
        maxSpeed = d.state === 'retreat' ? 9 : 7.5;
        d.timer -= dt;
        if (d.timer <= 0) {
          if (d.state === 'retreat') { d.state = 'chase'; d.timer = 2.5 + Math.random() * 3; }
          else if (this.divers < 2 && distP < 26 && this.lineOfSight(d.pos, chest)) {
            d.state = 'charge'; d.timer = 0.55; this.divers++;
            if (this.sfx) this.sfx.charge(d.pos);
          } else d.timer = 0.8 + Math.random();
        }
      } else if (d.state === 'charge') {
        // 予告：その場で止まって目が赤くまたたく
        ax = -d.vel.x * 5; ay = -d.vel.y * 5 + 2; az = -d.vel.z * 5;
        maxSpeed = 3;
        d.timer -= dt;
        if (d.timer <= 0) {
          d.state = 'dive'; d.timer = 1.6; d.hitDone = false;
          d.diveDir.copy(toP).normalize();
        }
      } else if (d.state === 'dive') {
        // ゆるく追いかけながら突っこむ
        _s.copy(toP).normalize();
        d.diveDir.lerp(_s, Math.min(1, dt * 1.6)).normalize();
        ax = (d.diveDir.x * 15 * DS - d.vel.x) * 6; ay = (d.diveDir.y * 15 * DS - d.vel.y) * 6; az = (d.diveDir.z * 15 * DS - d.vel.z) * 6;
        maxSpeed = 15 * DS;
        d.timer -= dt;
        if (!d.hitDone && distP < 0.95) {
          d.hitDone = true;
          if (this.onPlayerHit) this.onPlayerHit(10, d);
          d.vel.multiplyScalar(-0.6);
          d.state = 'retreat'; d.timer = 1.4; this.divers = Math.max(0, this.divers - 1);
        } else if (d.timer <= 0 || (distP > 3 && _s.dot(d.vel) < 0)) {
          // 外れた
          d.state = 'retreat'; d.timer = 1.2; this.divers = Math.max(0, this.divers - 1);
        }
      }
      // なかま同士はなれる
      for (const o of this.drones) {
        if (o === d || !o.alive) continue;
        const dx = d.pos.x - o.pos.x, dy = d.pos.y - o.pos.y, dz = d.pos.z - o.pos.z;
        const q = dx * dx + dy * dy + dz * dz;
        if (q < 2.6 && q > 1e-6) { const k = (2.6 - q) * 4 / q; ax += dx * k; ay += dy * k; az += dz * k; }
      }
      d.vel.x += ax * dt; d.vel.y += ay * dt; d.vel.z += az * dt;
      d.vel.multiplyScalar(Math.max(0, 1 - dt * 0.8));
      const sp = d.vel.length();
      if (sp > maxSpeed) d.vel.multiplyScalar(maxSpeed / sp);
      d.pos.addScaledVector(d.vel, dt);
      // 地面より上、建物にめりこまない
      const gy = W.groundAt(d.pos.x, d.pos.z, d.pos.y + 0.5, 0.3);
      if (d.pos.y < gy + 0.7) { d.pos.y = gy + 0.7; if (d.vel.y < 0) d.vel.y = 0; }
      if (W.pushPoint(d.pos, 0.45)) d.vel.multiplyScalar(0.85);
      d.pos.x = Math.max(-58, Math.min(58, d.pos.x)); d.pos.z = Math.max(-58, Math.min(58, d.pos.z));
      d.pos.y = Math.min(d.pos.y, 30);
      d.center.copy(d.pos);
      // 向き：プレイヤーの方を見て、進む方へかたむく
      const wantYaw = Math.atan2(-(chest.x - d.pos.x), -(chest.z - d.pos.z));
      let dyaw = wantYaw - d.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      d.yaw += dyaw * Math.min(1, dt * 6);
      const cy = Math.cos(d.yaw), sy = Math.sin(d.yaw);
      const fwd = -(d.vel.x * sy + d.vel.z * cy), side = d.vel.x * cy - d.vel.z * sy;
      d.pitch += ((-fwd * 0.06) - d.pitch) * Math.min(1, dt * 5);
      d.bank += ((-side * 0.07) - d.bank) * Math.min(1, dt * 5);
    }
    this.writeDrones();
  }

  lineOfSight(a, b) {
    _s.subVectors(b, a);
    const len = _s.length();
    _s.divideScalar(len);
    const hit = this.world.raycast(a, _s, len);
    return !hit;
  }

  writeDrones() {
    const t = this.time;
    for (let i = 0; i < this.MAXD; i++) {
      const d = this.drones[i];
      if (!d || !d.alive) {
        _m.makeScale(0, 0, 0);
        this.droneMesh.setMatrixAt(i, _m); this.eyeMesh.setMatrixAt(i, _m);
        continue;
      }
      const bob = Math.sin(t * 7 + d.phase) * 0.04;
      _e.set(d.pitch, d.yaw, d.bank, 'YXZ');
      _q.setFromEuler(_e);
      _v.set(d.pos.x, d.pos.y + bob, d.pos.z);
      _s.set(1, 1, 1);
      _m.compose(_v, _q, _s);
      this.droneMesh.setMatrixAt(i, _m);
      this.eyeMesh.setMatrixAt(i, _m);
      const f = d.flash;
      this.droneMesh.setColorAt(i, _col.setRGB(1 + f * 3, 1 + f * 3, 1 + f * 3));
      if (d.state === 'charge' || d.state === 'dive') {
        const blink = d.state === 'charge' ? (Math.sin(t * 40) > 0 ? 1 : 0.3) : 1;
        this.eyeMesh.setColorAt(i, _col.setRGB(5 * blink + f * 3, 0.5 * blink + f * 3, 0.3 * blink + f * 3));
      } else {
        this.eyeMesh.setColorAt(i, _col.setRGB(0.3 + f * 4, 2.2 + f * 2, 3.2 + f * 2));
      }
    }
    this.droneMesh.instanceMatrix.needsUpdate = true;
    this.eyeMesh.instanceMatrix.needsUpdate = true;
    this.droneMesh.instanceColor.needsUpdate = true;
    this.eyeMesh.instanceColor.needsUpdate = true;
  }

  // ねらいの手助け用：一番近いドローンまでの距離（音の大きさにも使う）
  nearestDroneDist(p) {
    let best = Infinity;
    for (const d of this.drones) if (d.alive) best = Math.min(best, d.pos.distanceTo(p));
    return best;
  }
}
