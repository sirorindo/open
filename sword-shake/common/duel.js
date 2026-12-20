// 1対1の決闘モード。
//  ・てきの「弱点」がひかる。「よこ斬り(↔)」か「たて斬り(↕)」かが出るので、同じ向きに斬ると大ダメージ（ちがうとカチンと小ダメージ）
//  ・てきが構えたら（赤くひかる）、剣を「よこにねかせて」受ける（スマホをよこ向きにする）。
//    構えの終わりぎわ（ゲージの緑のところ）で受けはじめると「はじき返し」で大ダメージ＋てきがよろける
//  ・ずっと受けっぱなしだと、3回目でガードがくずれる（ダメージ）
import * as THREE from '../lib/three.module.js';

const DIRS = {
  h: { arrow: '↔', name: 'よこ', long: 'よこ斬り', v: [1, 0] },
  v: { arrow: '↕', name: 'たて', long: 'たて斬り', v: [0, 1] },
};
const DIR_KEYS = Object.keys(DIRS);
const ENEMY_NAMES = ['かげの騎士', 'あかい騎士', 'くろい騎士', 'こおりの騎士', 'ほのおの騎士', 'まおう騎士'];
const ENEMY_COLORS = [0x6b7aa8, 0xc0504d, 0x333844, 0x5fb8e0, 0xe0773c, 0x9b59e0];

const ENEMY_Z = -4.2;
const PARRY_WINDOW = 0.6;   // 受けはじめてから、この秒数いないに当たると「はじき返し」
const GUARD_LIMIT = 2;      // ふつうのガードをつづけて受けられる回数

function arrowTexture(char) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = 'bold 110px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#000'; g.strokeText(char, 64, 70);
  g.fillStyle = '#fff44d'; g.fillText(char, 64, 70);
  return new THREE.CanvasTexture(c);
}

export function createDuel(scene, ui, getSwords) {
  const group = new THREE.Group(); scene.add(group);
  let state = 'off', stage = 0, hearts = 5, score = 0, msgT = 0;
  let enemy = null;
  let spotDir = 'h', stunT = 0, guards = 0;
  let blockSince = -1, now = 0, keyBlock = false;
  const best = () => Number(localStorage.getItem('sword-duel-best') || 0);

  const blockEl = document.createElement('div');
  blockEl.textContent = '🛡 受けている';
  blockEl.style.cssText = 'position:fixed;left:50%;bottom:232px;transform:translateX(-50%);padding:6px 16px;border-radius:20px;background:rgba(80,160,255,.8);color:#fff;font-weight:800;opacity:0;pointer-events:none;transition:opacity .08s';
  document.body.appendChild(blockEl);
  const guideEl = document.createElement('div');
  guideEl.id = 'duel-guide';
  guideEl.style.cssText = 'position:fixed;left:50%;bottom:64px;transform:translateX(-50%);max-width:88vw;text-align:center;padding:10px 20px;border-radius:14px;background:rgba(10,16,32,.82);border:2px solid #ffe14d;color:#fff;font-size:20px;font-weight:800;line-height:1.4;pointer-events:none;display:none';
  document.body.appendChild(guideEl);
  const timingEl = document.createElement('div'); timingEl.id = 'duel-timing';
  timingEl.style.cssText = 'position:fixed;left:50%;bottom:196px;transform:translateX(-50%);width:min(70vw,420px);height:22px;border-radius:11px;background:rgba(0,0,0,.6);border:2px solid #fff;overflow:hidden;display:none;pointer-events:none';
  const timingZone = document.createElement('div'); timingZone.style.cssText = 'position:absolute;top:0;bottom:0;background:rgba(77,255,176,.55)';
  const timingFill = document.createElement('div'); timingFill.style.cssText = 'position:absolute;left:0;top:0;bottom:0;background:rgba(255,80,80,.85);width:0';
  timingEl.append(timingZone, timingFill); document.body.appendChild(timingEl);
  let tut = 0, tutHits = 0, sparks = [];
  const arrowTex = {}; for (const k of DIR_KEYS) arrowTex[k] = arrowTexture(DIRS[k].arrow);

  function say(text, color = '#fff', sec = 1.0) { ui.msg.textContent = text; ui.msg.style.color = color; ui.msg.style.opacity = 1; msgT = sec; }
  function refresh() {
    ui.hearts.textContent = '♥'.repeat(Math.max(0, hearts)) + '♡'.repeat(Math.max(0, 5 - hearts));
    ui.stage.textContent = state === 'off' ? '' : `けっとう ${stage}人目 ${enemy ? enemy.name : ''}`;
    ui.score.textContent = state === 'off' ? '' : `スコア ${score}（ベスト ${best()}）`;
    ui.gaugeWrap.style.display = 'none';
    ui.hud.style.display = state === 'off' ? 'none' : 'block';
  }
  function hurtFlash() { ui.flash.style.opacity = 0.5; setTimeout(() => (ui.flash.style.opacity = 0), 150); }

  // ---- てきの見た目 ----
  function makeEnemy(n) {
    const color = ENEMY_COLORS[(n - 1) % ENEMY_COLORS.length];
    const g = new THREE.Group();
    const armor = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.5, emissive: 0x000000 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1f2c, roughness: 0.8 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.5, 16), armor); torso.position.y = 1.35;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14), armor); head.position.y = 2.35;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe14d });
    const eyes = [-1, 1].map((sx) => { const e = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.05), eyeMat); e.position.set(sx * 0.15, 2.38, 0.37); return e; });
    const legs = [-1, 1].map((sx) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 10), dark); l.position.set(sx * 0.3, 0.45, 0); return l; });
    const shoulder = [-1, 1].map((sx) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), armor); s.position.set(sx * 0.75, 1.95, 0); return s; });
    // 右手のけん（かまえ/ふりおろしで動かす）
    const arm = new THREE.Group(); arm.position.set(0.8, 1.95, 0.1);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.03), new THREE.MeshStandardMaterial({ color: 0xcfd6e6, metalness: 0.6, roughness: 0.3, emissive: 0x000000 }));
    blade.position.y = 0.8;
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.07), new THREE.MeshStandardMaterial({ color: 0x8a6a1a }));
    arm.add(blade, hilt);
    g.add(torso, head, ...eyes, ...legs, ...shoulder, arm);
    // HPバー
    const barBg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.14), new THREE.MeshBasicMaterial({ color: 0x222222 }));
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.14), new THREE.MeshBasicMaterial({ color: 0xff4d4d }));
    barBg.position.set(0, 3.0, 0.01); bar.position.set(0, 3.0, 0.02);
    g.add(barBg, bar);
    // 弱点（ひかる輪と矢じるし）
    const spot = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 32), new THREE.MeshBasicMaterial({ color: 0xfff44d, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    const arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowTex.right, depthTest: false, transparent: true }));
    arrow.scale.set(0.8, 0.8, 1);
    spot.add(ring, arrow); spot.position.set(0, 1.5, 0.75); g.add(spot);

    g.position.set(0, 0, ENEMY_Z);
    group.add(g);
    const maxHp = 20 + 5 * (n - 1);
    return { name: ENEMY_NAMES[(n - 1) % ENEMY_NAMES.length], g, armor, bladeMat: blade.material, eyes, eyeMat, arm, bar, spot, ring, arrow,
      hp: maxHp, maxHp, phase: 'idle', t: 1.2, windup: Math.max(1.7, 2.4 - 0.12 * n), flash: 0, dead: 0, shake: 0 };
  }
  function setSpot(dir) {
    spotDir = dir; if (!enemy) return;
    enemy.arrow.material.map = arrowTex[dir]; enemy.arrow.material.needsUpdate = true;
    const p = [[-0.35, 1.7], [0.35, 1.3], [0, 1.55], [-0.2, 2.3], [0.3, 1.9]][Math.floor(Math.random() * 5)];
    enemy.spot.position.set(p[0], p[1], 0.75);
  }
  function nextDir() { return Math.random() < 0.75 ? (spotDir === 'h' ? 'v' : 'h') : spotDir; }

  function spawnEnemy() {
    if (enemy) group.remove(enemy.g);
    enemy = makeEnemy(stage); stunT = 0; guards = 0;
    setSpot(nextDir());
    say(`${enemy.name} があらわれた！`, '#ffe14d', 1.6);
    refresh();
  }
  function start() {
    state = 'play'; stage = 1; hearts = 5; score = 0; blockSince = -1; tut = 0; tutHits = 0;
    ui.panel.style.display = 'none';
    spawnEnemy();
  }
  function stop() {
    if (enemy) { group.remove(enemy.g); enemy = null; }
    state = 'off'; ui.panel.style.display = 'none'; ui.msg.style.opacity = 0; blockEl.style.opacity = 0; guideEl.style.display = 'none'; timingEl.style.display = 'none'; refresh();
  }
  function gameOver() {
    state = 'over'; guideEl.style.display = 'none'; timingEl.style.display = 'none';
    const b = best(); const isBest = score > b;
    if (isBest) localStorage.setItem('sword-duel-best', String(score));
    ui.panel.style.display = 'block';
    ui.panelText.innerHTML = `<div style="font-size:30px;font-weight:800">まけちゃった…</div><div>${stage - 1}人 たおした ・ スコア ${score}</div>${isBest ? '<div style="color:#ffe14d">ベストスコア こうしん！</div>' : ''}`;
    refresh();
  }

  // ---- こうげき ----
  function addSpark(dirKey, color) {
    const v = DIRS[dirKey].v;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
    enemy.g.add(m); m.position.copy(enemy.spot.position); m.position.z += 0.3; m.rotation.z = Math.atan2(v[1], v[0]);
    sparks.push({ m, t: 0.3, dx: v[0], dy: v[1] });
  }
  function hurtEnemy(d, label, color) {
    enemy.hp -= d; enemy.knock = 0.3;
    if (tut < 2) enemy.hp = Math.max(enemy.hp, 2);     // 練習のあいだは、てきは倒れない enemy.flash = 0.2; enemy.shake = 0.2;
    const s = Math.max(0.001, enemy.hp / enemy.maxHp);
    enemy.bar.scale.x = s; enemy.bar.position.x = -(1 - s) * 0.9;
    say(label, color, 0.8);
    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = 0.8; score += 100 + stage * 30; say('たおした！！', '#7ee787', 1.6); refresh();
    }
  }
  function slash({ level, axis }) {
    if (state !== 'play' || !enemy || enemy.dead) return;
    if (isBlocking()) return;     // 受けているとちゅうの動きは攻撃にしない
    const c = axis === 'h' || axis === 'v' ? axis : null;
    if (c === spotDir) {
      if (tut === 0) { tutHits += 1; if (tutHits >= 2) tut = 1; }
      addSpark(c, 0xffe14d);
      const d = (2 + (level >= 1 ? 1 : 0)) * (stunT > 0 ? 2 : 1);
      score += d * 5; guards = 0;
      hurtEnemy(d, stunT > 0 ? `チャンス！ ${d}ダメージ！` : `${d}ダメージ！`, '#ffe14d');
      setSpot(nextDir());
    } else {
      score += 2; if (c) addSpark(c, 0x99aacc);
      hurtEnemy(1, `カチン！（${DIRS[spotDir].long}だよ）`, '#aab4c8');
    }
  }

  // ---- うけ ----
  const bv = new THREE.Vector3();
  function isBlocking() {
    if (keyBlock) return true;
    for (const s of getSwords()) {
      bv.set(0, 1, 0).applyQuaternion(s.sword.quaternion);
      if (Math.abs(bv.y) < 0.45 && Math.abs(bv.x) > 0.65 && s.fx.omega < 5) return true;
    }
    return false;
  }

  let lastImpact = null;
  function enemyImpact() {
    lastImpact = { blocking: isBlocking(), held: blockSince < 0 ? null : +(now - blockSince).toFixed(2), tut };
    if (!isBlocking()) {
      if (tut === 1) { say('ざんねん！ 剣を「よこ」にねかせて受けよう', '#ffb84d', 1.4); return; }
      hearts -= 1; guards = 0; hurtFlash(); say('いたっ！ 横にねかせて受けよう', '#ff6b6b', 1.0); refresh();
      if (hearts <= 0) gameOver();
      return;
    }
    if (tut === 1) tut = 2;
    const held = blockSince < 0 ? 99 : now - blockSince;
    if (held <= PARRY_WINDOW) {        // はじき返し！
      guards = 0; stunT = 2.8; enemy.phase = 'stun'; enemy.t = 2.8;
      score += 40; say('はじき返した！！ いまだ！', '#4dffb0', 1.2);
      hurtEnemy(2, 'はじき返した！！ いまだ！', '#4dffb0');
    } else {
      guards += 1;
      if (guards > GUARD_LIMIT) { guards = 0; hearts -= 1; hurtFlash(); say('ガードがくずれた！ はじき返そう', '#ff9f4d', 1.2); refresh(); if (hearts <= 0) gameOver(); }
      else { say(`ガード！（のこり${GUARD_LIMIT + 1 - guards}回）`, '#9fd4ff', 0.8); }
    }
  }

  function update(dt) {
    now += dt;
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) ui.msg.style.opacity = 0; }
    if (state !== 'play' || !enemy) return;
    // 受けはじめの時刻
    const bl = isBlocking();
    if (bl && blockSince < 0) blockSince = now; else if (!bl) blockSince = -1;

    const e = enemy;
    e.knock = Math.max(0, (e.knock || 0) - dt);
    for (let i = sparks.length - 1; i >= 0; i--) { const k = sparks[i]; k.t -= dt; k.m.material.opacity = Math.max(0, k.t / 0.3); k.m.scale.x = 1 + (0.3 - k.t) * 3; if (k.t <= 0) { k.m.parent && k.m.parent.remove(k.m); sparks.splice(i, 1); } }
    // よわてんのパルス
    const pulse = 1 + Math.sin(now * 8) * 0.12;
    e.spot.scale.setScalar(stunT > 0 ? 1.5 * pulse : pulse);
    e.spot.visible = e.phase !== 'windup' || true;
    e.flash = Math.max(0, e.flash - dt); e.shake = Math.max(0, e.shake - dt);
    e.g.position.x = e.shake > 0 ? Math.sin(now * 60) * 0.06 : 0;

    if (e.dead) {
      e.dead -= dt; const k = Math.max(0, e.dead / 0.8);
      e.g.scale.setScalar(1 + (1 - k) * 0.3); e.g.rotation.z = (1 - k) * 0.8; e.g.position.y = -(1 - k) * 0.8;
      if (e.dead <= 0) { stage += 1; spawnEnemy(); }
      return;
    }
    // てきの行動
    e.t -= dt;
    let glow = 0, armRot = -0.4;
    let lunge = 0, lean = 0;
    if (e.phase === 'idle') {
      armRot = -0.4 + Math.sin(now * 2) * 0.1;
      if (tut === 0) e.t = Math.max(e.t, 0.5);        // れんしゅう中は、まだ攻撃してこない
      const swinging = getSwords().some((s) => s.fx.omega > 3);
      if (e.t <= 0 && swinging && (e.hold = (e.hold || 0) + dt) < 1.2) { /* 振っている最中は、構えをはじめるのを少しまつ */ }
      else if (e.t <= 0) { e.hold = 0; e.phase = 'windup'; e.t = tut === 1 ? 3.2 : e.windup; e.wTotal = e.t; say('くるぞ！', '#ff6b6b', 0.8); }
    } else if (e.phase === 'windup') {
      const k = 1 - Math.max(0, e.t) / e.wTotal;            // 0→1
      lean = -k * 0.25; lunge = -k * 0.25;
      armRot = -0.4 + k * 2.6;                              // けんをふりあげる
      glow = 0.3 + 0.5 * Math.abs(Math.sin(now * 14));
      if (e.t <= 0) { e.phase = 'strike'; e.t = 0.18; enemyImpact(); }
    } else if (e.phase === 'strike') {
      armRot = 2.2 - (1 - Math.max(0, e.t) / 0.18) * 3.0;   // ふりおろす
      lunge = 0.9; lean = 0.35;
      if (e.t <= 0) { e.phase = 'recover'; e.t = 0.9; }
    } else if (e.phase === 'recover') {
      armRot = -0.8;
      if (e.t <= 0) { e.phase = 'idle'; e.t = 0.9 + Math.random() * 1.2 - Math.min(0.5, stage * 0.05); }
    } else if (e.phase === 'stun') {
      armRot = 0.6; stunT = Math.max(0, e.t); e.g.rotation.z = Math.sin(now * 10) * 0.06;
      if (e.t <= 0) { stunT = 0; e.phase = 'idle'; e.t = 1.0; e.g.rotation.z = 0; }
    }
    const kb = e.knock > 0 ? -e.knock : 0;
    e.g.position.z = ENEMY_Z + lunge + kb;
    e.g.rotation.x = lean;
    if (e.phase !== 'stun') e.g.position.y = Math.sin(now * 3) * 0.04;
    e.g.rotation.y = Math.sin(now * 1.2) * 0.12;
    e.arm.rotation.x = -armRot; e.arm.rotation.z = -0.3;
    const em = e.flash > 0 ? 0xffffff : 0x000000;
    e.armor.emissive.setHex(em);
    if (glow > 0) { e.armor.emissive.setRGB(glow, 0, 0); e.eyeMat.color.setHex(0xff2222); } else e.eyeMat.color.setHex(e.phase === 'stun' ? 0x66ccff : 0xffe14d);
    // 受けの合図（自分の剣が受けのかたちになったら画面を少しふちどる）
    blockEl.style.opacity = bl ? 1 : 0;
    // いま何をすればいいか、いつも画面に出す
    let g;
    const d = DIRS[spotDir];
    const sm = (t) => `<br><span style="font-size:15px;font-weight:600">${t}</span>`;
    const hint = d.name === 'よこ' ? '剣を左右にさっと振る（PC: マウスを左右にすばやく）' : '剣をたてにさっと振る（PC: マウスを上下にすばやく）';
    if (tut === 0) g = `① 光る輪の「${d.arrow} ${d.long}」で斬ろう！` + sm(`${hint}／あと ${Math.max(0, 2 - tutHits)} 回`);
    else if (e.phase === 'windup') {
      const left = Math.max(0, e.t);
      g = left <= PARRY_WINDOW ? '🛡 いま！ 剣をよこにねかせて受けよう！' : '🛡 くるぞ！ もうすこし… 緑のところで受けはじめよう' ;
      g += sm('スマホをよこ向きにする（PC: Bキーを押す／マウスを画面の左右のはしへ）');
    }
    else if (e.phase === 'stun') g = `⚡ チャンス！ 「${d.arrow} ${d.long}」で斬ろう（ダメージ2倍）`;
    else if (tut === 1) g = '② てきが剣をふりあげたら、剣を「よこ」にねかせて受ける練習！' + sm('スマホをよこ向きにする（PC: Bキーを押す）');
    else g = `「${d.arrow} ${d.long}」で斬ろう` + sm('てきが赤くなったら、よこにねかせて受ける。受けはじめがぴったりだと「はじき返し」！');
    // はじき返しのタイミングゲージ
    if (e.phase === 'windup') {
      const k = 1 - Math.max(0, e.t) / e.wTotal, z = 1 - PARRY_WINDOW / e.wTotal;
      timingEl.style.display = 'block';
      timingFill.style.width = (k * 100) + '%';
      timingZone.style.left = (z * 100) + '%'; timingZone.style.width = ((1 - z) * 100) + '%';
    } else timingEl.style.display = 'none';
    guideEl.innerHTML = g; guideEl.style.display = 'block';
  }

  refresh();
  return {
    start, stop, slash, update, get state() { return state; },
    toggle() { state === 'off' ? start() : stop(); },
    setKeyBlock(on) { keyBlock = on; },
    get info() { return enemy ? { phase: enemy.phase, hp: enemy.hp, spot: spotDir, guards, hearts, stun: stunT, stage, lastImpact } : null; },
    _force: { impact: () => enemyImpact(), setSpot },
  };
}
