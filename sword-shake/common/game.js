// モンスターをたおすゲーム。斬撃(技)が前にとんでいって、当たるとダメージ。
import * as THREE from '../lib/three.module.js';

const MON = {
  slime: { hp: 2, speed: 1.0, r: 0.55, color: 0x59d96a, score: 10 },
  ogre:  { hp: 5, speed: 0.8, r: 0.85, color: 0xe0773c, score: 30 },
  boss:  { hp: 14, speed: 0.6, r: 1.3, color: 0x9b59e0, score: 100 },
};
const WAVE_BY_LEVEL = [
  { radius: 0.9, dmg: 1 },
  { radius: 1.3, dmg: 2 },
  { radius: 1.8, dmg: 3 },
];
const GAUGE_MAX = 6;

export function createGame(scene, ui) {
  const group = new THREE.Group(); scene.add(group);
  const monsters = [], waves = [], pops = [];
  let state = 'off', stage = 0, hearts = 5, score = 0, gauge = 0, toSpawn = [], spawnT = 0, msgT = 0, clearT = 0;
  const best = () => Number(localStorage.getItem('sword-best') || 0);

  function say(text, color = '#fff', sec = 1.4) { ui.msg.textContent = text; ui.msg.style.color = color; ui.msg.style.opacity = 1; msgT = sec; }
  function refresh() {
    ui.hearts.textContent = '♥'.repeat(Math.max(0, hearts)) + '♡'.repeat(Math.max(0, 5 - hearts));
    ui.stage.textContent = state === 'off' ? '' : `ステージ ${stage}`;
    ui.score.textContent = state === 'off' ? '' : `スコア ${score}（ベスト ${best()}）`;
    ui.gauge.style.width = (Math.min(gauge, GAUGE_MAX) / GAUGE_MAX * 100) + '%';
    ui.gaugeWrap.style.display = state === 'off' ? 'none' : 'block';
    ui.gaugeWrap.classList.toggle('full', gauge >= GAUGE_MAX);
    ui.hud.style.display = state === 'off' ? 'none' : 'block';
  }

  function makeMonster(kind) {
    const k = MON[kind];
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: k.color, roughness: 0.5, emissive: 0x000000 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(k.r, 24, 16), mat);
    body.scale.set(1, 0.85, 1); body.position.y = k.r * 0.85;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), pupil = new THREE.MeshBasicMaterial({ color: 0x111111 });
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(k.r * 0.18, 12, 8), eyeMat);
      e.position.set(sx * k.r * 0.35, k.r * 1.05, k.r * 0.8);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(k.r * 0.09, 8, 6), pupil);
      pu.position.set(sx * k.r * 0.35, k.r * 1.05, k.r * 0.95);
      g.add(e, pu);
    }
    if (kind !== 'slime') {   // つの
      for (const sx of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(k.r * 0.15, k.r * 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xf5e6b0 }));
        h.position.set(sx * k.r * 0.5, k.r * 1.65, 0); h.rotation.z = -sx * 0.3; g.add(h);
      }
    }
    const barBg = new THREE.Mesh(new THREE.PlaneGeometry(k.r * 1.6, 0.1), new THREE.MeshBasicMaterial({ color: 0x222222 }));
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(k.r * 1.6, 0.1), new THREE.MeshBasicMaterial({ color: 0xff4d4d }));
    barBg.position.set(0, k.r * 2.0 + 0.2, 0.01); bar.position.set(0, k.r * 2.0 + 0.2, 0.02);
    g.add(body, barBg, bar);
    return { kind, k, g, body, mat, bar, hp: k.hp, t: Math.random() * 6, flash: 0, dead: 0 };
  }

  function spawn(kind) {
    const m = makeMonster(kind);
    const x = (Math.random() * 2 - 1) * 3.2;
    m.g.position.set(x, 0, -10 - Math.random() * 1.5);
    group.add(m.g); monsters.push(m);
  }

  function startStage(n) {
    stage = n; toSpawn = [];
    const slimes = 2 + n, ogres = Math.floor((n - 1) / 2);
    for (let i = 0; i < slimes; i++) toSpawn.push('slime');
    for (let i = 0; i < ogres; i++) toSpawn.splice(1 + Math.floor(Math.random() * toSpawn.length), 0, 'ogre');
    if (n % 5 === 0) toSpawn.push('boss');
    spawnT = 1.0; clearT = 0;
    say(n % 5 === 0 ? `ステージ ${n}  ボスだ！` : `ステージ ${n}`, '#ffe14d');
    refresh();
  }

  function start() {
    for (const m of monsters) group.remove(m.g); monsters.length = 0;
    for (const w of waves) group.remove(w.mesh); waves.length = 0;
    state = 'play'; hearts = 5; score = 0; gauge = 0;
    ui.panel.style.display = 'none';
    startStage(1);
  }
  function stop() {
    for (const m of monsters) group.remove(m.g); monsters.length = 0;
    for (const w of waves) group.remove(w.mesh); waves.length = 0;
    state = 'off'; ui.panel.style.display = 'none'; ui.msg.style.opacity = 0; refresh();
  }
  function gameOver() {
    state = 'over';
    const b = best(); const isBest = score > b;
    if (isBest) localStorage.setItem('sword-best', String(score));
    ui.panel.style.display = 'block';
    ui.panelText.innerHTML = `<div style="font-size:30px;font-weight:800">ゲームオーバー</div><div>ステージ ${stage} ・ スコア ${score}</div>${isBest ? '<div style="color:#ffe14d">ベストスコア こうしん！</div>' : ''}`;
    refresh();
  }

  // 斬撃 → 前にとぶ波
  const waveGeo = new THREE.RingGeometry(0.5, 0.6, 40, 1, 0, Math.PI * 0.9);
  function slash({ level, dir, x = 0.28 }) {
    if (state !== 'play') return;
    let lv = level;
    const ult = level >= 1 && gauge >= GAUGE_MAX;      // ゲージがたまった強い斬撃 = ひっさつ(ぜんたいこうげき)
    if (ult) {
      gauge = 0;
      say('ひっさつ！！！', '#ff4df0', 1.0);
      for (const m of monsters) if (m.dead === 0) damage(m, 5);
      refresh(); return;
    }
    const spec = WAVE_BY_LEVEL[Math.min(lv, 2)];
    const dx = Math.max(-1, Math.min(1, (dir ? dir.x : 0))) * 0.5;
    const v = new THREE.Vector3(dx, 0, -1).normalize().multiplyScalar(13);
    const mesh = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: [0x66e0ff, 0xffe14d, 0xff4df0][Math.min(lv, 2)], transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.position.set(x, 1.0, -1.3); mesh.scale.setScalar(spec.radius * 1.4); mesh.rotation.x = -Math.PI / 2 + 0.15; mesh.rotation.z = Math.PI / 2;
    group.add(mesh);
    waves.push({ mesh, v, spec, age: 0, hit: new Set() });
  }

  function damage(m, d) {
    m.hp -= d; m.flash = 0.2;
    m.bar.scale.x = Math.max(0.001, m.hp / m.k.hp);
    m.bar.position.x = -(1 - m.bar.scale.x) * m.k.r * 0.8;
    if (m.hp <= 0 && m.dead === 0) {
      m.dead = 0.35; score += m.k.score; gauge = Math.min(GAUGE_MAX, gauge + 1);
      refresh();
    } else if (m.dead === 0) { gauge = Math.min(GAUGE_MAX, gauge + 0.5); refresh(); }
  }

  function update(dt) {
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) ui.msg.style.opacity = 0; }
    if (state !== 'play') return;
    // 出現
    if (toSpawn.length) { spawnT -= dt; if (spawnT <= 0) { spawn(toSpawn.shift()); spawnT = Math.max(1.2, 3.0 - stage * 0.15); } }
    // 波
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i]; w.age += dt;
      w.mesh.position.addScaledVector(w.v, dt);
      w.mesh.material.opacity = Math.max(0, 0.9 - w.age * 0.6);
      for (const m of monsters) {
        if (m.dead || w.hit.has(m)) continue;
        const dx = m.g.position.x - w.mesh.position.x, dz = m.g.position.z - w.mesh.position.z;
        if (Math.hypot(dx, dz) < w.spec.radius + m.k.r) { w.hit.add(m); damage(m, w.spec.dmg); }
      }
      if (w.age > 1.4) { group.remove(w.mesh); waves.splice(i, 1); }
    }
    // モンスター
    for (let i = monsters.length - 1; i >= 0; i--) {
      const m = monsters[i]; m.t += dt;
      if (m.dead) {
        m.dead -= dt; const s = 1 + (0.35 - Math.max(0, m.dead)) * 2; m.g.scale.setScalar(s); m.mat.opacity = 1; m.mat.transparent = true; m.mat.opacity = Math.max(0, m.dead / 0.35);
        if (m.dead <= 0) { group.remove(m.g); monsters.splice(i, 1); }
        continue;
      }
      const sp = m.k.speed * (1 + stage * 0.04);
      m.g.position.z += sp * dt;
      m.g.position.x += Math.sin(m.t * 2) * 0.3 * dt;
      m.body.scale.y = 0.85 + Math.sin(m.t * 6) * 0.08;
      m.flash = Math.max(0, m.flash - dt);
      m.mat.emissive.setHex(m.flash > 0 ? 0xffffff : 0x000000);
      if (m.g.position.z > -1.2) {      // とどいた！
        hearts -= m.kind === 'boss' ? 2 : 1;
        m.dead = 0.2; m.hp = 0; say('いたっ！', '#ff6b6b', 0.7);
        ui.flash.style.opacity = 0.5; setTimeout(() => (ui.flash.style.opacity = 0), 150);
        refresh();
        if (hearts <= 0) { gameOver(); return; }
      }
    }
    // ステージクリア
    if (!toSpawn.length && !monsters.length) {
      clearT += dt;
      if (clearT === dt) { say('ステージ クリア！', '#7ee787', 1.6); score += stage * 20; refresh(); }
      if (clearT > 2.2) startStage(stage + 1);
    }
  }

  refresh();
  return { start, stop, slash, update, get state() { return state; }, toggle() { state === 'off' ? start() : stop(); } };
}
