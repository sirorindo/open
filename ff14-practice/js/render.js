// 3D表示(Three.js)。図形だけで作る(ゲームの素材は使わない)。
import * as THREE from '../lib/three.module.js';

export class View {
  constructor(canvas, sim) {
    this.sim = sim;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0b0e14);
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    this.yaw = 0; this.pitch = 0.5; this.dist = 11;
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(5, 12, 6); this.scene.add(dl);
    // 床と目盛り
    const R = sim.settings.arenaR;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshStandardMaterial({ color: 0x1a2236 }));
    floor.rotation.x = -Math.PI / 2; this.scene.add(floor);
    for (let r = 5; r <= R; r += 5) this.scene.add(this.ring(r, 0.04, 0x2f3d63, 0.01));
    const g = new THREE.GridHelper(R * 2, R * 2 / 5, 0x2a3555, 0x202a45); g.position.y = 0.005; this.scene.add(g);
    // 的
    this.enemyGroup = new THREE.Group(); this.scene.add(this.enemyGroup);
    this.dummy = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.6, 20), new THREE.MeshStandardMaterial({ color: 0xc9a46b }));
    this.dummy.position.y = 0.8; this.enemyGroup.add(this.dummy);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.8, 0.7); this.enemyGroup.add(nose);   // 的の向き(+z)
    this.circle = null; this.melee = null; this.sectors = new THREE.Group(); this.scene.add(this.sectors);
    this.buildEnemy();
    // 自分
    this.me = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1.0, 4, 12), new THREE.MeshStandardMaterial({ color: 0x4aa3ff }));
    body.position.y = 0.85; this.me.add(body);
    const dir = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0xffe066 }));
    dir.rotation.x = Math.PI / 2; dir.position.set(0, 1.0, 0.55); this.me.add(dir);
    this.scene.add(this.me);
    this.vx = sim.player.x; this.vz = sim.player.z; this.vf = sim.player.facing;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  ring(r, w, color, y, opacity = 1) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r + w, 96), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; return m;
  }
  sector(inner, outer, center, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32, 1, center - Math.PI / 4, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; return m;
  }
  buildEnemy() {
    const e = this.sim.enemy, mr = this.sim.common.meleeRange;
    for (const o of [this.circle, this.melee]) if (o) { this.scene.remove(o); }
    this.circle = this.ring(e.r, 0.06, 0xffd24a, 0.03); this.scene.add(this.circle);
    this.melee = this.ring(e.r + mr, 0.04, 0xff7a7a, 0.03, 0.7); this.scene.add(this.melee);
    this.sectors.clear();
    const inner = e.r, outer = e.r + 5;
    this.sectors.add(this.sector(inner, outer, Math.PI / 2, 0xff4d4d));    // 背面(-z)
    this.sectors.add(this.sector(inner, outer, 0, 0x4d8dff));              // 側面(+x)
    this.sectors.add(this.sector(inner, outer, Math.PI, 0x4d8dff));        // 側面(-x)
    this.dummy.scale.set(Math.max(1, e.r), 1, Math.max(1, e.r));
    this.enemyGroup.position.set(e.x, 0, e.z);
  }
  setGuides(pos, melee) { this.sectors.visible = pos; this.melee.visible = melee; }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  render(dt, camDelta) {
    this.yaw += camDelta.yaw; this.pitch = Math.max(0.1, Math.min(1.3, this.pitch + camDelta.pitch)); this.dist = Math.max(4, Math.min(24, this.dist + camDelta.zoom));
    const p = this.sim.player, k = 1 - Math.exp(-dt * 25);      // 突進などの瞬間移動をなめらかに見せる
    this.vx += (p.x - this.vx) * k; this.vz += (p.z - this.vz) * k;
    let df = p.facing - this.vf; df = Math.atan2(Math.sin(df), Math.cos(df)); this.vf += df * Math.min(1, dt * 18);
    this.me.position.set(this.vx, 0, this.vz); this.me.rotation.y = this.vf;
    const c = Math.cos(this.pitch), s = Math.sin(this.pitch);
    this.cam.position.set(this.vx + Math.sin(this.yaw) * c * this.dist, s * this.dist + 1, this.vz + Math.cos(this.yaw) * c * this.dist);
    this.cam.lookAt(this.vx, 1, this.vz);
    this.r.render(this.scene, this.cam);
  }
}
