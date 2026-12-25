// 武器：マシンガン・ショットガン・ビームガンの3丁（ミッションで持ちかえる。たんけんは マシンガン）。形はコードで組む。撃つ＝光線（レイキャスト）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const DEG = Math.PI / 180;
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _hit = new THREE.Vector3(), _n = new THREE.Vector3(), _mz = new THREE.Vector3(), _f = new THREE.Vector3();
const _skip = [];

export const MACHINE_GUN = {
  id: 'mg', name: 'マシンガン',
  mag: 30, rate: 0.092, damage: 12, range: 220,
  spreadHip: 1.15, spreadAds: 0.2, bloomPerShot: 0.2, bloomMax: 2.4, bloomRecover: 5.5,
  kick: 0.62, kickAds: 0.4, yawKick: 0.26, climb: 0.33,
  reload: 1.65, adsFov: 0.72, adsTime: 0.16,
  auto: 34, // おまかせ しゃげきが とどく遠さ
};
// 近くで ドカン：8つの たまが ひろがる。遠いと弱い
export const SHOTGUN = {
  id: 'sg', name: 'ショットガン', snd: 'shotgun',
  mag: 6, rate: 0.78, damage: 11, pellets: 8, far: 14, range: 70,
  spreadHip: 4.2, spreadAds: 2.6, bloomPerShot: 0.5, bloomMax: 1, bloomRecover: 5,
  kick: 2.5, kickAds: 1.8, yawKick: 0.5, climb: 0.16, punch: 2.4,
  reload: 1.45, adsFov: 0.86, adsTime: 0.14, auto: 16,
};
// まっすぐ太い光：ならんだ敵も盾も つきぬける
export const BEAMGUN = {
  id: 'bm', name: 'ビームガン', snd: 'beam', beam: true,
  mag: 8, rate: 0.6, damage: 48, pierce: 4, range: 220, steady: 0.3,
  spreadHip: 0.3, spreadAds: 0.05, bloomPerShot: 0.2, bloomMax: 0.6, bloomRecover: 4,
  kick: 1.2, kickAds: 0.8, yawKick: 0.2, climb: 0.2, punch: 1.5,
  reload: 1.6, adsFov: 0.6, adsTime: 0.2, auto: 60,
};
export const GUNS = { mg: MACHINE_GUN, sg: SHOTGUN, bm: BEAMGUN };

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
    this.kept = {};   // 持ちかえたとき、前の銃に のこっている たま
    this.swapT = 0; this.pumpT = 0;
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
    const sight = () => [
      B(0.04, 0.05, 0.07, 0, 0.095, -0.03, M),     // 照準の台（高くして銃が視界をふさがないように）
      B(0.058, 0.01, 0.075, 0, 0.123, -0.03, D),
      B(0.006, 0.05, 0.045, 0.026, 0.153, -0.035, D), // 照準のわく（左右と上：まん中は見通せる）
      B(0.006, 0.05, 0.045, -0.026, 0.153, -0.035, D),
      B(0.058, 0.007, 0.045, 0, 0.181, -0.035, D),
    ];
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
      ...sight(),
      B(0.012, 0.03, 0.03, 0.046, 0.0, 0.05, O), // 横のつまみ
    ];
    const merged = mergeGeometries(body.map(colorize), false);
    this.gunMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.6 });
    const gun = new THREE.Mesh(merged, this.gunMat);
    const mgG = new THREE.Group(); root.add(mgG); mgG.add(gun);
    // マガジン（リロードで動く）
    const magG = mergeGeometries([B(0.048, 0.17, 0.085, 0, -0.085, 0, 0x23272c), B(0.052, 0.02, 0.09, 0, -0.17, 0, O)].map(colorize), false);
    this.mag = new THREE.Mesh(magG, this.gunMat);
    this.magBase = new THREE.Vector3(0, -0.05, -0.08);
    this.mag.position.copy(this.magBase);
    this.mag.rotation.x = 0.14;
    mgG.add(this.mag);
    // 光る部品：照準の点と横の線
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.2, 3.0), toneMapped: false });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.2), glowMat);
    strip.position.set(0.043, 0.0, -0.35); mgG.add(strip);
    const strip2 = strip.clone(); strip2.position.x = -0.043; mgG.add(strip2);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.4, 0.3), toneMapped: false }));
    dot.position.set(0, 0.153, -0.05); root.add(dot);
    this.sightY = 0.153; // 覗き込みで目の高さに合わせる点
    this.models = { mg: { g: mgG, mag: this.mag, base: this.magBase, z: -0.77 } };

    // ショットガン：太い2本の銃身と、撃つたびに 前後する オレンジの にぎり
    const add = (id, parts, magParts, base, z) => {
      const g = new THREE.Group(); g.visible = false; root.add(g);
      g.add(new THREE.Mesh(mergeGeometries([...parts, ...sight()].map(colorize), false), this.gunMat));
      const mag = new THREE.Mesh(mergeGeometries(magParts.map(colorize), false), this.gunMat); mag.position.copy(base); g.add(mag);
      this.models[id] = { g, mag, base, z };
      return g;
    };
    const R = 0xd8432a, W = 0xe9edf0;
    const sg = add('sg', [
      B(0.105, 0.12, 0.36, 0, -0.005, 0.02, R), B(0.112, 0.03, 0.3, 0, 0.03, 0.02, D),
      CY(0.034, 0.52, 0.036, 0.014, -0.4, G, 16), CY(0.034, 0.52, -0.036, 0.014, -0.4, G, 16),
      CY(0.043, 0.06, 0.036, 0.014, -0.65, O, 16), CY(0.043, 0.06, -0.036, 0.014, -0.65, O, 16),
      CY(0.024, 0.4, 0, -0.045, -0.34, D), B(0.05, 0.12, 0.06, 0, -0.1, 0.14, D, -0.32),
      B(0.07, 0.1, 0.24, 0, -0.02, 0.32, D), B(0.078, 0.13, 0.05, 0, -0.03, 0.45, R),
    ], [B(0.05, 0.05, 0.12, 0, 0, 0, 0xffc21e)], new THREE.Vector3(0, -0.08, -0.02), -0.7);
    this.pump = new THREE.Mesh(mergeGeometries([B(0.12, 0.075, 0.18, 0, -0.045, -0.36, O), B(0.124, 0.012, 0.15, 0, -0.03, -0.36, D), B(0.124, 0.012, 0.15, 0, -0.058, -0.36, D)].map(colorize), false), this.gunMat);
    sg.add(this.pump);

    // ビームガン：白い体に 青い光の輪。撃つと 輪が 手前から先へ 光りなおす
    const bm = add('bm', [
      B(0.085, 0.105, 0.4, 0, 0, 0.02, W), B(0.09, 0.03, 0.36, 0, -0.045, 0.02, 0x2f6fae), B(0.03, 0.03, 0.52, 0, 0.05, -0.42, W), B(0.03, 0.03, 0.52, 0, -0.03, -0.42, W),
      B(0.07, 0.12, 0.07, 0, 0.01, -0.68, 0x2f6fae), B(0.045, 0.12, 0.055, 0, -0.1, 0.13, D, -0.32), B(0.06, 0.09, 0.2, 0, -0.01, 0.31, 0x2f6fae), B(0.068, 0.12, 0.04, 0, -0.02, 0.42, W),
    ], [B(0.05, 0.13, 0.08, 0, -0.06, 0, 0x2f6fae), B(0.054, 0.05, 0.05, 0, -0.06, 0, 0x7fe6ff)], new THREE.Vector3(0, -0.05, -0.08), -0.8);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.5, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.6, 4), toneMapped: false }));
    core.position.set(0, 0.01, -0.42); bm.add(core);
    this.coils = [-0.24, -0.35, -0.46, -0.57].map((z) => {
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 6, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.8, 3), toneMapped: false }));
      c.position.set(0, 0.01, z); bm.add(c); return c;
    });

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

  // 持ちかえる（のこりの たまは 銃ごとに おぼえる）
  setGun(id, quiet) {
    if (!this.models[id]) return;
    this.kept[this.cfg.id] = this.ammo;
    this.cfg = GUNS[id];
    this.ammo = this.kept[id] ?? this.cfg.mag;
    this.reloading = false; this.reloadT = 0; this.cool = 0.12; this.bloom = 0; this.pumpT = 0; this.flashT = 0;
    const m = this.models[id];
    for (const k in this.models) this.models[k].g.visible = k === id;
    this.mag = m.mag; this.magBase = m.base; this.muzzle.position.z = m.z;
    if (!quiet) this.swapT = 1;
  }
  // ぜんぶの銃を まんタンに（ウェーブの あいだ）
  fillAll() { this.kept = {}; this.ammo = this.cfg.mag; this.reloading = false; this.reloadT = 0; }

  setQuality(high) { this.light.visible = high; }

  get spreadDeg() {
    const c = this.cfg;
    return c.spreadHip + (c.spreadAds - c.spreadHip) * this.adsT + this.bloom * (1 - this.adsT * 0.6) + (this.moveSpread || 0) * (c.steady || 1);
  }

  startReload() {
    if (this.reloading || this.ammo >= this.cfg.mag) return false;
    this.reloading = true; this.reloadT = 0;
    this.events.push('reloadStart');
    return true;
  }

  reset() {
    this.fillAll(); this.cool = 0; this.bloom = 0; this.swapT = 0;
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
    _f.copy(_d);
    _r.setFromMatrixColumn(cam.matrixWorld, 0); _u.setFromMatrixColumn(cam.matrixWorld, 1);
    this.muzzle.getWorldPosition(_mz);
    let first = true; // 1発で なんこ当たっても「あたった」は1回
    for (let k = 0; k < (c.pellets || 1); k++) {
      // ばらつき（円の中に一様に）
      const sp = this.spreadDeg * DEG;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * Math.tan(sp);
      _d.copy(_f).addScaledVector(_r, Math.cos(a) * r).addScaledVector(_u, Math.sin(a) * r).normalize();
      const wh = ctx.world.raycast(_o, _d, c.range);
      const maxT = wh ? wh.t : c.range;
      if (c.pierce) _skip.length = 0;
      let eh = ctx.enemies.raycast(_o, _d, maxT), stopped = false;
      for (let n = 0; eh && n < (c.pierce || 1); n++) {
        const e = eh.enemy;
        _hit.copy(_o).addScaledVector(_d, eh.t);
        _n.copy(_d).negate();
        ctx.fx.sparks(_hit, _n, c.pellets ? 4 : 9, false);
        const dmg = c.far && eh.t > c.far ? c.damage * Math.max(0.3, c.far / eh.t) : c.damage;
        const killed = ctx.enemies.damage(e, dmg, _hit, _d, c);
        if (first && !e.blocked) ctx.sfx.hit(killed);
        if (ctx.onHit) ctx.onHit(e, killed, first);
        first = false;
        if (!c.pierce) { stopped = true; break; }
        _skip.push(e);
        eh = ctx.enemies.raycast(_o, _d, maxT, _skip);
      }
      if (!stopped) {
        if (wh) {
          _hit.copy(_o).addScaledVector(_d, wh.t);
          _n.set(wh.nx, wh.ny, wh.nz);
          if (_hit.y > -1.3) ctx.fx.sparks(_hit, _n, c.pellets ? 3 : 7, true);
          else ctx.fx.glow(_hit, { r: 0.6, g: 0.8, b: 1 }, 3, 0.3); // 海に落ちた
        } else _hit.copy(_o).addScaledVector(_d, c.range);
      }
      if (c.beam) ctx.fx.beam(_mz, _hit); else ctx.fx.tracer(_mz, _hit);
    }
    // 銃口の光
    ctx.fx.emit(c.beam ? { x: _mz.x, y: _mz.y, z: _mz.z, r: 0.4, g: 0.8, b: 1, i: 1.2, w: 0.3, life: 0.08 } : { x: _mz.x, y: _mz.y, z: _mz.z, r: 1, g: 0.7, b: 0.35, i: 0.9, w: 0.2, life: 0.05 });

    // 反動：見た目（パンチ）と、少しずつ上がる分（クライム）
    const kick = (c.kick + (c.kickAds - c.kick) * this.adsT) * (p.crouched ? 0.8 : 1);
    p.recoil(kick * DEG, (Math.random() - 0.5) * 2 * c.yawKick * DEG * (1 - this.adsT * 0.4), c.climb);
    this.bloom = Math.min(c.bloomMax, this.bloom + c.bloomPerShot);
    this.kickV += c.punch || 1;
    this.pumpT = 1;
    this.flashT = c.beam ? 0 : 0.045;
    this.flash.rotation.z = Math.random() * Math.PI;
    const fs = (0.8 + Math.random() * 0.5) * (1 - this.adsT * 0.45);
    this.flash.scale.set(fs, fs, 0.8 + Math.random() * 0.6);
    ctx.sfx[c.snd || 'shot']();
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
    // 持ちかえ：下から すっと上がる
    if (this.swapT > 0) { this.swapT = Math.max(0, this.swapT - dt * 3.6); root.position.y -= this.swapT * 0.16; root.rotation.x -= this.swapT * 0.7; }
    if (this.pumpT > 0) this.pumpT = Math.max(0, this.pumpT - dt / this.cfg.rate);
    if (this.cfg.id === 'sg') this.pump.position.z = Math.sin(Math.min(1, Math.max(0, (0.75 - this.pumpT) / 0.6)) * Math.PI) * 0.12;
    if (this.cfg.id === 'bm') this.coils.forEach((c, i) => { const k = Math.max(0, Math.min(1, (1 - this.pumpT) * 5 - i)); c.material.color.setRGB(0.15 + k * 0.3, 0.3 + k * 1.9, 0.5 + k * 3); });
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
