// ミッション：青い光のかこいの中で 5つのウェーブを しのぐ、始まりと終わりのある遊び。
// ウェーブの順：よこく（カード）→ たたかう → クリア（体力と弾が満タン）→ つぎ。さいごは ボス。
import * as THREE from 'three';
import { Roller, ShieldBot, Orb, Boss } from './robots.js';

export const AREA = { x0: -18, x1: 18, z0: 22, z1: 56.5 };
const MID = { x: 0, z: 40 };
// n：出る順（d ドローン、r ころころ、s たて）。max：同時に いる数
export const WAVES = [
  { n: 'ddddd', max: 4, art: 'droneArt', title: 'ドローン', hint: 'とびまわる てきを ねらおう' },
  { n: 'rrdrdr', max: 4, art: 'rollerArt', title: 'ころころロボ', hint: 'あかい せんから よけて、めを まわしたら うつ！', isNew: true },
  { n: 'ssdsds', max: 4, art: 'shieldArt', title: 'たてロボ', hint: 'たてが あがったら うつ！ うちつづけても われるよ', isNew: true },
  { n: 'rsddrsdrd', max: 5, art: 'mixArt', title: 'みんなで きた！', hint: 'じゅうを もちかえて みよう' },
  { boss: true, art: 'bossArt', title: 'クレーンロボ', hint: 'きいろく ひかる ところを ねらえ！', isNew: true },
];
const LEVELS = { easy: { hurt: 0.5, speed: 0.78, boss: 0.7, dash: 1 }, normal: { hurt: 1.5, speed: 1.2, boss: 1.15, dash: 2, more: 1.5 } };

export class Mission {
  constructor(scene, world, fx, sfx, enemies) {
    this.scene = scene; this.world = world; this.fx = fx; this.sfx = sfx; this.mgr = enemies;
    this.on = false; this.phase = 'off'; this.t = 0; this.wave = 0; this.slow = 0; this.shakeT = 0;
    this.orbs = []; this.boss = null; this.onCard = this.onHurt = this.onWin = this.onHint = null;
    // 光のかこい（下が明るく、上へ消える）
    const pos = [], col = [], H = 3.2, { x0, x1, z0, z1 } = AREA;
    const wall = (ax, az, bx, bz) => {
      const v = [[ax, 0, az, 1], [bx, 0, bz, 1], [bx, H, bz, 0], [ax, 0, az, 1], [bx, H, bz, 0], [ax, H, az, 0]];
      for (const [x, y, z, k] of v) { pos.push(x, y, z); col.push(0.004 * k, 0.07 * k, 0.12 * k); }
    };
    wall(x0, z0, x1, z0); wall(x1, z0, x1, z1); wall(x1, z1, x0, z1); wall(x0, z1, x0, z0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.fence = new THREE.Group();
    this.fence.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })));
    const rail = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.2, 3), toneMapped: false });
    const bar = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), rail); m.position.set(x, 0.05, z); this.fence.add(m); };
    bar(x1 - x0, 0.09, 0, z0); bar(x1 - x0, 0.09, 0, z1); bar(0.09, z1 - z0, x0, (z0 + z1) / 2); bar(0.09, z1 - z0, x1, (z0 + z1) / 2);
    this.fence.visible = false; scene.add(this.fence);
    // ボスの衝撃波：床を ひろがる 赤い輪（ジャンプで とびこえる）
    this.ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.9, 0.25), transparent: true, opacity: 0.8, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true), this.ringMat);
    this.ring.visible = false; this.ring.frustumCulled = false; scene.add(this.ring);
    this.waveR = 0;
    // 敵が出てくるところの 光の柱（使い回し）
    this.gates = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 9, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.32, 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.position.y = 4.5; m.visible = false; m.userData.t = 0; scene.add(m); this.gates.push(m);
    }
    this.ctx = {
      player: null, speed: 1, mid: MID.x,
      hurt: (n, e) => this.onHurt && this.onHurt(n * this.lv.hurt, e),
      take: () => this.mgr.robots.filter((r) => r.alive && (r.state === 'charge' || r.state === 'dive') && r.kind === 'roller').length < this.lv.dash,
      free: () => {},
      keepIn: (p, r) => {
        const a = p.x, b = p.z;
        p.x = Math.max(AREA.x0 + r, Math.min(AREA.x1 - r, p.x)); p.z = Math.max(AREA.z0 + r, Math.min(AREA.z1 - r, p.z));
        const hit = Math.abs(a - p.x) + Math.abs(b - p.z) > 1e-4;
        return this.world.pushOut(p, r, 2, 0.45) || hit;
      },
      orb: (from, dir) => {
        let o = this.orbs.find((q) => !q.alive);
        if (!o) { if (this.orbs.length >= 12) return; o = new Orb(this.mgr); this.orbs.push(o); this.mgr.addRobot(o); }
        o.fire(from, dir, 8.2 * this.ctx.speed); this.sfx.pop();
      },
      wave: (x, z) => { this.waveR = 2.5; this.waveHit = false; this.ring.position.set(x, 0, z); this.ring.visible = true; },
      shake: (k) => { this.shakeT = Math.max(this.shakeT, k); },
      tell: (kind, sec) => this.onHint && this.onHint(kind, sec),
      drones: () => this.mgr.drones.filter((d) => d.alive).length,
      call: (x, z) => { for (const s of [-1, 1]) this.spawn('d', { x: x + s * 5, z: z + 2 }); },
    };
    this.lv = LEVELS.easy;
    enemies.onBossBreak = (b, n) => { this.shakeT = 0.8; if (this.onHint) this.onHint(n === 2 ? 'core' : 'break', 1.6); };
    enemies.onBossDown = () => {
      // さいごの一撃：すこしだけ ゆっくり。のこった敵も いっしょに消える
      this.slow = 1.1; this.shakeT = 1; this.phase = 'bossdown';
      for (const o of this.orbs) if (o.alive) o.off();
      for (const d of this.mgr.drones) if (d.alive) { d.alive = false; this.fx.glow(d.pos, { r: 0.5, g: 0.9, b: 1 }, 10, 0.8); }
      this.ring.visible = false;
    };
  }

  get bossWave() { return !!(WAVES[this.wave] && WAVES[this.wave].boss); }
  get total() { return WAVES.length; }
  // 画面に出す のこり：まだ出ていない敵も ふくめる
  get left() { return this.queue.length + this.mgr.list.filter((e) => e.alive && !e.small && e.kind !== 'weak' && e.kind !== 'boss').length; }

  start(level, wave, player, soft = 1) {
    this.stop();
    this.mgr.clearAll();
    this.on = true; this.lv = { ...(LEVELS[level] || LEVELS.easy) }; this.lv.hurt *= soft; this.ctx.speed = this.lv.speed; this.ctx.player = player;
    this.mgr.droneSpeed = this.lv.speed;
    this.fence.visible = true; this.slow = 0; this.shakeT = 0;
    player.pos.set(MID.x, 0, 49); player.yaw = 0; player.pitch = 0; player.smoothY = 0; player.updateEye();
    this.wave = wave; this.queue = []; this.intro();
  }
  stop() {
    if (this.on) this.mgr.clearAll();
    this.on = false; this.phase = 'off'; this.boss = null; this.orbs = []; this.queue = []; this.slow = 0; this.shakeT = 0;
    this.fence.visible = false; this.ring.visible = false;
    for (const g of this.gates) g.visible = false;
  }
  intro() {
    const w = WAVES[this.wave];
    this.phase = 'intro'; this.t = 2.7; this.queue = w.boss ? [] : [...(w.n + w.n).slice(0, Math.round(w.n.length * (this.lv.more || 1)))]; this.gap = 0; // つよい：数も 1.5ばい
    if (this.onCard) this.onCard(w, this.wave);
    this.sfx.wave(w.boss);
  }

  // 出てくる場所：プレイヤーから離れた、できるだけ 前のほう
  spot(player) {
    let best = null, bs = -1e9;
    for (let i = 0; i < 9; i++) {
      const x = AREA.x0 + 2.5 + Math.random() * (AREA.x1 - AREA.x0 - 5), z = AREA.z0 + 2.5 + Math.random() * (AREA.z1 - AREA.z0 - 5);
      const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz);
      const front = (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / (d || 1);
      const s = Math.min(d, 17) + front * 7 + Math.random() * 4 - (d < 9 ? 30 : 0);
      if (s > bs) { bs = s; best = { x, z }; }
    }
    return best;
  }
  spawn(k, at) {
    let e;
    if (k === 'd') e = this.mgr.addDrone(at.x, 3 + Math.random() * 2, at.z);
    else { this.ctx.keepIn(Object.assign(this._p || (this._p = new THREE.Vector3()), { x: at.x, y: 0, z: at.z }), 1); e = k === 'r' ? new Roller(this.mgr, this._p.x, this._p.z) : new ShieldBot(this.mgr, this._p.x, this._p.z);
      const P = this.ctx.player.pos; e.yaw = Math.atan2(-(P.x - e.pos.x), -(P.z - e.pos.z)); e.center.set(e.pos.x, 1, e.pos.z); e.group.scale.setScalar(0.01); this.mgr.addRobot(e); }
    if (!e) return;
    const g = this.gates.find((m) => !m.visible) || this.gates[0];
    g.position.x = at.x; g.position.z = at.z; g.visible = true; g.userData.t = 0.7;
    this.sfx.gate();
  }

  update(dt, player) {
    const c = this.ctx; c.player = player;
    this.t -= dt;
    for (const g of this.gates) if (g.visible) { g.userData.t -= dt; const k = Math.max(0, g.userData.t / 0.7); g.material.opacity = k; g.scale.set(0.4 + k, 1, 0.4 + k); if (k <= 0) g.visible = false; }
    if (this.phase === 'intro' && this.t <= 0) {
      this.phase = 'fight';
      if (WAVES[this.wave].boss) {
        // あいてが 目の前に おりてくるように、プレイヤーから 遠いがわへ
        const z = player.pos.z > 39 ? AREA.z0 + 6 : AREA.z1 - 6;
        this.boss = new Boss(this.mgr, 0, z, this.lv.boss); this.mgr.addRobot(this.boss);
        for (const w of this.boss.weak) this.mgr.list.push(w);
      }
    } else if (this.phase === 'fight' && !this.boss) {
      this.gap -= dt;
      const w = WAVES[this.wave];
      const here = this.left - this.queue.length;
      if (this.queue.length && this.gap <= 0 && here < w.max + (this.lv.more ? 2 : 0)) { this.spawn(this.queue.shift(), this.spot(player)); this.gap = 0.85; }
      else if (!this.queue.length && here === 0) {
        this.phase = 'clear'; this.t = 2.1;
        for (const o of this.orbs) if (o.alive) o.off();
        this.sfx.waveClear();
        if (this.onClear) this.onClear(this.wave);
      }
    } else if (this.phase === 'clear' && this.t <= 0) { this.wave++; this.mgr.sweep(); this.intro(); }
    else if (this.phase === 'bossdown' && this.boss && this.boss.gone) { this.phase = 'win'; this.t = 1.5; }
    else if (this.phase === 'win' && this.t <= 0) { this.phase = 'done'; if (this.onWin) this.onWin(); return; }

    for (const r of [...this.mgr.robots]) {
      if (!r.alive && r.kind !== 'boss') continue;
      if (r.kind === 'roller' || r.kind === 'shield') {
        if (r.appear < 1) { r.appear = Math.min(1, r.appear + dt * 2.2); r.group.scale.setScalar(Math.max(0.01, r.appear * (1 + Math.sin(r.appear * Math.PI) * 0.25))); }
        // ロボットどうしは はなれる・プレイヤーに めりこまない
        for (const o of this.mgr.robots) if (o !== r && o.alive && (o.kind === 'roller' || o.kind === 'shield')) { const dx = r.pos.x - o.pos.x, dz = r.pos.z - o.pos.z, d = Math.hypot(dx, dz) || 0.01; if (d < 2.1) { r.pos.x += dx / d * (2.1 - d) * 0.5; r.pos.z += dz / d * (2.1 - d) * 0.5; } }
        const dx = r.pos.x - player.pos.x, dz = r.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 0.01;
        if (d < 1.8 && player.pos.y < 1.3) { r.pos.x += dx / d * (1.8 - d); r.pos.z += dz / d * (1.8 - d); }
      }
      r.update(dt, c);
      if (!this.on) return; // 体力が なくなって おわった
    }
    // 衝撃波
    if (this.ring.visible) {
      this.waveR += 9.5 * c.speed * dt;
      const k = Math.max(0, 1 - this.waveR / 30);
      this.ring.scale.set(this.waveR, 0.35 + k * 0.45, this.waveR); this.ring.position.y = this.ring.scale.y / 2; this.ringMat.opacity = 0.25 + k * 0.6;
      const d = Math.hypot(player.pos.x - this.ring.position.x, player.pos.z - this.ring.position.z);
      if (!this.waveHit && Math.abs(d - this.waveR) < 0.5) {
        if (player.pos.y < 0.4) { this.waveHit = true; c.hurt(20, this.boss); } else if (!this.jumped) { this.jumped = true; if (this.onHint) this.onHint('jumped', 1); }
      }
      if (k <= 0) { this.ring.visible = false; this.jumped = false; }
    }
  }

  // かこいの外へ出ない・ボスに めりこまない
  hold(player) {
    const p = player.pos, r = 0.6, x = p.x, z = p.z;
    p.x = Math.max(AREA.x0 + r, Math.min(AREA.x1 - r, p.x)); p.z = Math.max(AREA.z0 + r, Math.min(AREA.z1 - r, p.z));
    if (this.boss && this.boss.group.visible) { const dx = p.x - this.boss.pos.x, dz = p.z - this.boss.pos.z, d = Math.hypot(dx, dz) || 0.01; if (d < 4.6 && this.boss.pos.y < 5) { p.x = this.boss.pos.x + dx / d * 4.6; p.z = this.boss.pos.z + dz / d * 4.6; } }
    if (p.x !== x || p.z !== z) player.updateEye();
  }
}
