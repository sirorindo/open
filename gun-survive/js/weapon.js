// 武器：段階1はマシンガン1丁。形はコードで組む。撃つ＝光線（レイキャスト）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const DEG = Math.PI / 180;
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _hit = new THREE.Vector3(), _n = new THREE.Vector3(), _mz = new THREE.Vector3();

export const MACHINE_GUN = {
  id: 'mg', name: 'マシンガン',
  mag: 30, rate: 0.092, damage: 12, range: 220,
  spreadHip: 1.15, spreadAds: 0.2, bloomPerShot: 0.2, bloomMax: 2.4, bloomRecover: 5.5,
  kick: 0.62, kickAds: 0.4, yawKick: 0.26, climb: 0.33,
  reload: 1.65, adsFov: 0.72, adsTime: 0.16,
};

function part(geo, hex, mat = 'metal') { geo.userData.c = hex; geo.userData.m = mat; return geo; }
function colorize(geo) {
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  const c = new THREE.Color(geo.userData.c);
  const n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const B = (w, h, d, x, y, z, hex, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return part(g, hex); };
const CY = (r, len, x, y, z, hex, seg = 12) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z); return part(g, hex); };

// マズルフラッシュの絵（星形）をキャンバスで描く
function flashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,220,150,0.9)'); grd.addColorStop(1, 'rgba(255,140,40,0)');
  g.fillStyle = grd;
  g.beginPath();
  const spikes = 7;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2, r = i % 2 ? 18 : 62;
    g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Weapon {
  constructor(camera, cfg = MACHINE_GUN) {
    this.cfg = cfg;
    this.camera = camera;
    this.ammo = cfg.mag;
    this.cool = 0; this.reloading = false; this.reloadT = 0;
    this.bloom = 0; this.adsT = 0; this.sprintT = 0;
    this.kickZ = 0; this.kickR = 0; this.kickV = 0; this.flashT = 0;
    this.swayX = 0; this.swayY = 0; this.swayVX = 0; this.swayVY = 0;
    this.shotCount = 0;
    this.events = []; // 'reloadStart' など
    this.buildModel();
  }

  buildModel() {
    // 0.5 倍の大きさで目の近くに置く（かべにめりこまないように）
    const S = 0.5;
    const root = new THREE.Group();
    root.scale.setScalar(S);
    this.root = root;
    this.camera.add(root);
    const G = 0x4b535d, D = 0x2a3036, M = 0x606a74, O = 0xf08a1c;
    const body = [
      B(0.08, 0.1, 0.42, 0, 0, 0, G),            // 機関部
      B(0.05, 0.022, 0.38, 0, 0.06, -0.01, D),   // 上のレール
      B(0.082, 0.085, 0.3, 0, -0.003, -0.35, M), // 前の握り
      B(0.086, 0.018, 0.26, 0, 0.022, -0.35, O), // オレンジの線
      B(0.07, 0.03, 0.06, 0, -0.06, -0.42, D),   // 下の出っぱり
      CY(0.017, 0.24, 0, 0.012, -0.6, D),        // 銃身
      CY(0.027, 0.07, 0, 0.012, -0.72, G, 8),    // 先の部品
      B(0.045, 0.12, 0.055, 0, -0.1, 0.13, D, -0.32), // 握り
      B(0.06, 0.085, 0.22, 0, -0.012, 0.31, M),  // 肩当て
      B(0.066, 0.12, 0.04, 0, -0.025, 0.43, D),  // 肩当ての端
      B(0.04, 0.05, 0.07, 0, 0.095, -0.03, M),     // 照準の台（高くして銃が視界をふさがないように）
      B(0.058, 0.01, 0.075, 0, 0.123, -0.03, D),
      B(0.006, 0.05, 0.045, 0.026, 0.153, -0.035, D), // 照準のわく（左右と上：まん中は見通せる）
      B(0.006, 0.05, 0.045, -0.026, 0.153, -0.035, D),
      B(0.058, 0.007, 0.045, 0, 0.181, -0.035, D),
      B(0.012, 0.03, 0.03, 0.046, 0.0, 0.05, O), // 横のつまみ
    ];
    const merged = mergeGeometries(body.map(colorize), false);
    this.gunMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.6 });
    const gun = new THREE.Mesh(merged, this.gunMat);
    root.add(gun);
    // マガジン（リロードで動く）
    const magG = mergeGeometries([B(0.048, 0.17, 0.085, 0, -0.085, 0, 0x23272c), B(0.052, 0.02, 0.09, 0, -0.17, 0, O)].map(colorize), false);
    this.mag = new THREE.Mesh(magG, this.gunMat);
    this.magBase = new THREE.Vector3(0, -0.05, -0.08);
    this.mag.position.copy(this.magBase);
    this.mag.rotation.x = 0.14;
    root.add(this.mag);
    // 光る部品：照準の点と横の線
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.2, 3.0), toneMapped: false });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.2), glowMat);
    strip.position.set(0.043, 0.0, -0.35); root.add(strip);
    const strip2 = strip.clone(); strip2.position.x = -0.043; root.add(strip2);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.4, 0.3), toneMapped: false }));
    dot.position.set(0, 0.153, -0.05); root.add(dot);
    this.sightY = 0.153; // 覗き込みで目の高さに合わせる点

    // 銃口とマズルフラッシュ
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0.012, -0.77); root.add(this.muzzle);
    const tex = flashTexture();
    const fm = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(2.2, 1.6, 0.95), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    this.flash = new THREE.Group();
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), fm);
    const sg1 = new THREE.PlaneGeometry(0.5, 0.2); sg1.rotateY(Math.PI / 2); sg1.translate(0, 0, -0.2);
    const sg2 = sg1.clone(); sg2.rotateZ(Math.PI / 2);
    const side1 = new THREE.Mesh(sg1, fm), side2 = new THREE.Mesh(sg2, fm);
    this.flash.add(front, side1, side2);
    this.flash.visible = false;
    this.muzzle.add(this.flash);
    this.light = new THREE.PointLight(0xffb060, 0, 9, 1.6);
    this.light.position.set(0, 0, -0.2);
    this.muzzle.add(this.light);
    root.traverse((o) => { o.frustumCulled = false; o.renderOrder = 5; });
    this.hipPos = new THREE.Vector3(0.135, -0.135, -0.33);
    this.adsPos = new THREE.Vector3(0, -this.sightY * S, -0.24);
  }

  setQuality(high) { this.light.visible = high; }

  get spreadDeg() {
    const c = this.cfg;
    return c.spreadHip + (c.spreadAds - c.spreadHip) * this.adsT + this.bloom * (1 - this.adsT * 0.6) + (this.moveSpread || 0);
  }

  startReload() {
    if (this.reloading || this.ammo >= this.cfg.mag) return false;
    this.reloading = true; this.reloadT = 0;
    this.events.push('reloadStart');
    return true;
  }

  reset() {
    this.ammo = this.cfg.mag; this.reloading = false; this.reloadT = 0; this.cool = 0; this.bloom = 0;
  }

  // ctx: {inp, player, world, enemies, fx, sfx, onHit(enemy, killed), rumble}
  update(dt, ctx) {
    const c = this.cfg, p = ctx.player, inp = ctx.inp;
    this.events.length = 0;
    const adsWant = inp.ads && !p.sprinting ? 1 : 0;
    this.adsT += (adsWant - this.adsT) * Math.min(1, dt / c.adsTime * 2.2);
    if (Math.abs(adsWant - this.adsT) < 0.002) this.adsT = adsWant;
    this.sprintT += ((p.sprinting ? 1 : 0) - this.sprintT) * Math.min(1, dt * 9);
    const hz = Math.hypot(p.vel.x, p.vel.z);
    this.moveSpread = (Math.min(1, hz / 5) * 0.9 + (p.onGround ? 0 : 1.4)) * (1 - this.adsT * 0.75) * (p.crouched ? 0.6 : 1);
    this.bloom = Math.max(0, this.bloom - c.bloomRecover * dt * (inp.fire ? 0.35 : 1));

    // リロード
    if (inp.reload) this.startReload();
    if (this.reloading) {
      const before = this.reloadT;
      this.reloadT += dt / c.reload;
      if (before < 0.22 && this.reloadT >= 0.22) ctx.sfx.magOut();
      if (before < 0.62 && this.reloadT >= 0.62) ctx.sfx.magIn();
      if (before < 0.84 && this.reloadT >= 0.84) ctx.sfx.bolt();
      if (this.reloadT >= 1) { this.reloading = false; this.reloadT = 0; this.ammo = c.mag; this.events.push('reloadDone'); }
    }

    // 撃つ
    this.cool -= dt;
    const canFire = !this.reloading && this.sprintT < 0.35;
    if (inp.fire && p.sprinting) p.cancelSprint();
    if (inp.fire && canFire) {
      if (this.ammo <= 0) {
        if (!this._emptyClick) { ctx.sfx.empty(); this._emptyClick = true; }
        this.startReload();
      } else {
        let guard = 0;
        while (this.cool <= 0 && this.ammo > 0 && guard++ < 3) {
          this.shoot(ctx);
          this.cool += c.rate;
        }
      }
    } else {
      this._emptyClick = false;
    }
    if (this.cool < 0) this.cool = 0;

    this.animate(dt, ctx);
  }

  shoot(ctx) {
    const c = this.cfg, cam = this.camera, p = ctx.player;
    this.ammo--; this.shotCount++;
    cam.updateMatrixWorld(true);
    cam.getWorldPosition(_o);
    cam.getWorldDirection(_d);
    // ばらつき（円の中に一様に）
    const sp = this.spreadDeg * DEG;
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * Math.tan(sp);
    _r.setFromMatrixColumn(cam.matrixWorld, 0); _u.setFromMatrixColumn(cam.matrixWorld, 1);
    _d.addScaledVector(_r, Math.cos(a) * r).addScaledVector(_u, Math.sin(a) * r).normalize();

    const wh = ctx.world.raycast(_o, _d, c.range);
    const maxT = wh ? wh.t : c.range;
    const eh = ctx.enemies.raycast(_o, _d, maxT);
    this.muzzle.getWorldPosition(_mz);
    if (eh) {
      _hit.copy(_o).addScaledVector(_d, eh.t);
      _n.copy(_d).negate();
      ctx.fx.sparks(_hit, _n, 9, false);
      const killed = ctx.enemies.damage(eh.enemy, c.damage, _hit, _d);
      ctx.sfx.hit(killed);
      if (ctx.onHit) ctx.onHit(eh.enemy, killed);
    } else if (wh) {
      _hit.copy(_o).addScaledVector(_d, wh.t);
      _n.set(wh.nx, wh.ny, wh.nz);
      if (_hit.y > -1.3) ctx.fx.sparks(_hit, _n, 7, true);
      else ctx.fx.glow(_hit, { r: 0.6, g: 0.8, b: 1 }, 3, 0.3); // 海に落ちた
    } else {
      _hit.copy(_o).addScaledVector(_d, c.range);
    }
    ctx.fx.tracer(_mz, _hit);
    // 銃口の光
    ctx.fx.emit({ x: _mz.x, y: _mz.y, z: _mz.z, r: 1, g: 0.7, b: 0.35, i: 1.6, w: 0.5, life: 0.05 });

    // 反動：見た目（パンチ）と、少しずつ上がる分（クライム）
    const kick = (c.kick + (c.kickAds - c.kick) * this.adsT) * (p.crouched ? 0.8 : 1);
    p.recoil(kick * DEG, (Math.random() - 0.5) * 2 * c.yawKick * DEG * (1 - this.adsT * 0.4), c.climb);
    this.bloom = Math.min(c.bloomMax, this.bloom + c.bloomPerShot);
    this.kickV += 1;
    this.flashT = 0.045;
    this.flash.rotation.z = Math.random() * Math.PI;
    const fs = (0.8 + Math.random() * 0.5) * (1 - this.adsT * 0.45);
    this.flash.scale.set(fs, fs, 0.8 + Math.random() * 0.6);
    ctx.sfx.shot();
    if (ctx.rumble) ctx.rumble(0.35, 0.6, 60);
  }

  animate(dt, ctx) {
    const p = ctx.player, root = this.root;
    // 反動のばね
    this.kickZ += this.kickV * 0.035; this.kickR += this.kickV * 0.05; this.kickV = 0;
    this.kickZ *= Math.max(0, 1 - dt * 16); this.kickR *= Math.max(0, 1 - dt * 13);
    // 見回したときのゆれ（遅れてついてくる）
    const look = p.lookDelta;
    this.swayVX += (-look.x * 0.9 - this.swayX * 90 - this.swayVX * 14) * dt;
    this.swayVY += (look.y * 0.9 - this.swayY * 90 - this.swayVY * 14) * dt;
    this.swayX += this.swayVX * dt; this.swayY += this.swayVY * dt;
    this.swayX = Math.max(-0.03, Math.min(0.03, this.swayX)); this.swayY = Math.max(-0.03, Math.min(0.03, this.swayY));
    const ads = this.adsT, spr = this.sprintT * (1 - ads);
    const bobK = 1 - ads * 0.85;
    const bx = Math.cos(p.bobPhase) * 0.006 * p.bobAmp * bobK, by = -Math.abs(Math.sin(p.bobPhase)) * 0.008 * p.bobAmp * bobK;
    root.position.lerpVectors(this.hipPos, this.adsPos, ads);
    root.position.x += bx + this.swayX * (1 - ads * 0.7) + spr * 0.02;
    root.position.y += by + this.swayY * (1 - ads * 0.7) - spr * 0.04 - p.landDip * 0.25;
    root.position.z += this.kickZ * (1 - ads * 0.5);
    root.rotation.set(this.kickR * 0.6 * (1 - ads * 0.6) + spr * -0.35, spr * 0.6, spr * 0.25);
    // リロードのうごき
    if (this.reloading) {
      const t = this.reloadT, k = Math.sin(Math.min(1, t) * Math.PI);
      root.rotation.x += -0.25 * k; root.rotation.z += 0.55 * k; root.position.y -= 0.03 * k;
      // マガジン：外す→入れる
      let m = 0;
      if (t > 0.18 && t < 0.4) m = (t - 0.18) / 0.22;
      else if (t >= 0.4 && t < 0.55) m = 1;
      else if (t >= 0.55 && t < 0.68) m = 1 - (t - 0.55) / 0.13;
      this.mag.position.set(this.magBase.x, this.magBase.y - m * 0.3, this.magBase.z + m * 0.08);
      this.mag.visible = !(t > 0.38 && t < 0.5);
    } else {
      this.mag.position.copy(this.magBase); this.mag.visible = true;
    }
    // フラッシュ
    if (this.flashT > 0) {
      this.flashT -= dt;
      this.flash.visible = true;
      this.light.intensity = 26;
    } else {
      this.flash.visible = false;
      this.light.intensity = 0;
    }
  }
}
