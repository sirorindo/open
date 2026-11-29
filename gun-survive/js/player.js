// プレイヤー：一人称の移動（歩く・ダッシュ・ジャンプ・しゃがみ）と、見る向き
import * as THREE from 'three';

const STAND_H = 1.75, CROUCH_H = 1.15, EYE_STAND = 1.62, EYE_CROUCH = 1.05;
const RADIUS = 0.38, STEP = 0.45, GRAVITY = 20, JUMP_V = 6.9, AIR_STEP = 0.35; // AIR_STEP：空中で ふちに手が届けば 上がれる
const SPEED_WALK = 5.2, SPEED_SPRINT = 8.4, SPEED_CROUCH = 2.7, ADS_K = 0.62;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.punchP = 0; this.punchY = 0; // 反動の見た目（もどる）
    this.lookDelta = new THREE.Vector2();
    this.eyePos = new THREE.Vector3();
    this.reset();
  }

  reset() {
    const s = this.world.spawn;
    this.pos.copy(s.pos); this.vel.set(0, 0, 0);
    this.yaw = s.yaw; this.pitch = 0; this.punchP = 0; this.punchY = 0;
    this.onGround = true; this.crouched = false; this.sprinting = false; this.sprintLatch = false;
    this.height = STAND_H; this.eye = EYE_STAND; this.smoothY = this.pos.y;
    this.bobPhase = 0; this.bobAmp = 0; this.landDip = 0; this.stepDist = 0;
    this.hp = 100; this.maxHp = 100; this.hurtT = 0; this.sinceHurt = 99;
    this.events = [];
    this.updateEye();
  }

  cancelSprint() { this.sprinting = false; this.sprintLatch = false; }

  // 反動：pitchKick（ラジアン）だけ上へ。climb の割合は戻らない
  recoil(pitchKick, yawKick, climb) {
    this.punchP += pitchKick * (1 - climb);
    this.pitch += pitchKick * climb;
    this.punchY += yawKick * 0.6;
    this.yaw += yawKick * 0.4;
    this.clampPitch();
  }

  clampPitch() { this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch)); }

  // 向きを変える（dYaw, dPitch はラジアン）
  turn(dYaw, dPitch) {
    this.yaw += dYaw; this.pitch += dPitch;
    this.clampPitch();
    this.lookDelta.x += dYaw; this.lookDelta.y += dPitch;
  }

  damage(n) {
    this.hp = Math.max(0, this.hp - n);
    this.hurtT = 1; this.sinceHurt = 0;
  }

  update(dt, inp, opts) {
    const W = this.world;
    this.events.length = 0;
    // 反動の見た目は ばねで戻る
    this.punchP *= Math.max(0, 1 - dt * 10);
    this.punchY *= Math.max(0, 1 - dt * 10);
    this.hurtT = Math.max(0, this.hurtT - dt * 2.2);
    this.sinceHurt += dt;
    if (this.sinceHurt > 3.5 && this.hp > 0 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 14 * dt);

    // しゃがみ（切りかえ）
    if (inp.crouch) {
      if (this.crouched) this.tryStand(); else { this.crouched = true; this.cancelSprint(); }
    }
    // ダッシュ：コントローラは左スティック押しこみで入り、止まると切れる。キーボードは Shift を押している間
    const mvMag = Math.hypot(inp.moveX, inp.moveY);
    if (inp.sprintToggle) this.sprintLatch = !this.sprintLatch;
    if (inp.moveY < 0.35 || mvMag < 0.3) this.sprintLatch = false;
    const wantSprint = (this.sprintLatch || inp.sprintHold) && inp.moveY > 0.35 && !opts.ads;
    if (wantSprint && this.crouched) this.tryStand();
    this.sprinting = wantSprint && !this.crouched;

    // 移動
    let speed = this.crouched ? SPEED_CROUCH : this.sprinting ? SPEED_SPRINT : SPEED_WALK;
    if (opts.ads) speed *= ADS_K;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wx = (cy * inp.moveX - sy * inp.moveY) * speed;
    const wz = (-sy * inp.moveX - cy * inp.moveY) * speed;
    const acc = this.onGround ? 55 : 14;
    let dx = wx - this.vel.x, dz = wz - this.vel.z;
    const dl = Math.hypot(dx, dz), maxD = acc * dt;
    if (dl > maxD) { dx *= maxD / dl; dz *= maxD / dl; }
    this.vel.x += dx; this.vel.z += dz;

    if (inp.jump && this.onGround) {
      if (this.crouched) this.tryStand();
      if (!this.crouched) { this.vel.y = JUMP_V; this.onGround = false; this.events.push('jump'); }
    }

    // 高さ（しゃがみ）をなめらかに
    const targetH = this.crouched ? CROUCH_H : STAND_H;
    this.height += (targetH - this.height) * Math.min(1, dt * 14);
    const targetEye = this.crouched ? EYE_CROUCH : EYE_STAND;
    this.eye += (targetEye - this.eye) * Math.min(1, dt * 14);

    // 細かく分けて動かす（すり抜けない）
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / n;
    for (let i = 0; i < n; i++) this.step(h);

    if (this.pos.y < -6) { this.pos.copy(W.spawn.pos); this.vel.set(0, 0, 0); }

    // 頭のゆれと足音
    const hz = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && hz > 0.5) {
      this.bobPhase += dt * hz * 1.75;
      this.stepDist += hz * dt;
      const stride = this.sprinting ? 2.1 : 1.6;
      if (this.stepDist > stride) { this.stepDist = 0; this.events.push('step'); }
    }
    this.bobAmp += ((this.onGround ? Math.min(1, hz / SPEED_WALK) : 0) - this.bobAmp) * Math.min(1, dt * 8);
    this.landDip *= Math.max(0, 1 - dt * 7);

    // 目の高さ：段差は少し遅らせて、ガクッとしないように
    if (this.onGround) {
      this.smoothY += (this.pos.y - this.smoothY) * Math.min(1, dt * 16);
      if (Math.abs(this.pos.y - this.smoothY) > 0.6) this.smoothY = this.pos.y - Math.sign(this.pos.y - this.smoothY) * 0.6;
    } else this.smoothY = this.pos.y;
    this.updateEye();
  }

  step(h) {
    const W = this.world, p = this.pos, v = this.vel;
    p.x += v.x * h; p.z += v.z * h;
    const stepUp = this.onGround ? STEP : AIR_STEP;
    W.pushOut(p, RADIUS, this.height, p.y + stepUp);
    const support = W.groundAt(p.x, p.z, p.y + stepUp, RADIUS * 0.7);
    if (this.onGround) {
      if (support >= p.y - 0.36) { p.y = support; v.y = 0; }
      else { this.onGround = false; v.y = Math.min(v.y, 0); }
    }
    if (!this.onGround) {
      v.y -= GRAVITY * h;
      let ny = p.y + v.y * h;
      if (v.y > 0) {
        const ceil = W.ceilingAt(p.x, p.z, p.y + this.height, ny + this.height, RADIUS * 0.8);
        if (ny + this.height > ceil) { ny = ceil - this.height; v.y = 0; }
      }
      if (ny <= support) {
        const impact = -v.y;
        ny = support; v.y = 0; this.onGround = true;
        if (impact > 4) { this.landDip = Math.min(0.14, impact * 0.012); this.events.push('land'); }
      }
      p.y = ny;
    }
  }

  tryStand() {
    const W = this.world, p = this.pos;
    const ceil = W.ceilingAt(p.x, p.z, p.y + CROUCH_H - 0.05, p.y + STAND_H, RADIUS * 0.8);
    if (ceil > p.y + STAND_H) this.crouched = false;
  }

  updateEye() {
    const bob = this.onGround ? Math.abs(Math.sin(this.bobPhase)) * 0.035 * this.bobAmp : 0;
    this.eyePos.set(this.pos.x, this.smoothY + this.eye - this.landDip + bob, this.pos.z);
  }

  applyCamera(cam) {
    cam.position.copy(this.eyePos);
    cam.rotation.set(this.pitch + this.punchP, this.yaw + this.punchY, Math.sin(this.bobPhase * 0.5) * 0.004 * this.bobAmp, 'YXZ');
  }
}
