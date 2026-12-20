// 画面(PC側)の共通ふるまい。つなぎ方(transport)は版ごとに差し替える。
import * as THREE from '../lib/three.module.js';
import { createScene } from './sword-scene.js';
import { yawOffsetFor } from './orientation.js';
import { createEffects } from './effects.js';
import { createGame } from './game.js';
import { createDuel } from './duel.js';

export async function startViewer({ connect, title }) {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const scene = createScene($('c'));
  if (params.has('debug')) window.__sword = scene;
  if (params.has('smooth')) scene.setSmooth(Number(params.get('smooth')));

  // プレイヤー(1人目=右の剣、2人目=左の剣)。2人目はiPhoneがつながったときだけ出る。
  const players = {};
  function makePlayer(id, swordObj, labelEl) {
    const P = { id, sw: swordObj, rawQ: new THREE.Quaternion(), yaw: new THREE.Quaternion(), out: new THREE.Quaternion(),
      fx: createEffects(scene.scene, swordObj.sword, labelEl, params), lastCalN: -1, first: true, haveData: false };
    P.apply = () => { P.out.copy(P.yaw).multiply(P.rawQ); P.sw.setTarget(P.out); };
    P.calibrate = () => { P.yaw.copy(yawOffsetFor(P.rawQ)); P.apply(); };
    P.fx.onSlash = (e) => (duel.state === 'play' ? duel.slash(e) : game.slash(e));
    players[id] = P;
    return P;
  }
  const game = createGame(scene.scene, {
    hud: $('gamehud'), hearts: $('g-hearts'), stage: $('g-stage'), score: $('g-score'), gauge: $('g-gauge'), gaugeWrap: $('g-gaugewrap'),
    msg: $('g-msg'), panel: $('g-panel'), panelText: $('g-paneltext'), flash: $('g-flash'),
  });
  // (duel は下で作る)
  const gameUi = {
    hud: $('gamehud'), hearts: $('g-hearts'), stage: $('g-stage'), score: $('g-score'), gauge: $('g-gauge'), gaugeWrap: $('g-gaugewrap'),
    msg: $('g-msg'), panel: $('g-panel'), panelText: $('g-paneltext'), flash: $('g-flash'),
  };
  const duel = createDuel(scene.scene, gameUi, () => Object.values(players).map((P) => ({ sword: P.sw.sword, fx: P.fx })));
  let mode = params.has('duel') ? 'duel' : 'game';       // いま遊んでいるモード
  const cur = () => (mode === 'duel' ? duel : game);
  const startMode = (m) => { game.stop(); duel.stop(); mode = m; cur().start(); };
  const P1 = makePlayer('1', { sword: scene.sword, setTarget: (q) => scene.setTarget(q) }, $('skill'));
  function ensureP2() {
    if (players['2']) return players['2'];
    const so = scene.addSword(-0.28, 0xbfd7ff, 0xd94a4a);
    so.sword.visible = true;
    return makePlayer('2', so, $('skill'));
  }
  if (params.get('players') === '2') ensureP2();
  $('gameBtn').onclick = () => (game.state === 'off' ? startMode('game') : game.stop());
  $('duelBtn').onclick = () => (duel.state === 'off' ? startMode('duel') : duel.stop());
  $('g-again').onclick = () => startMode(mode);
  $('g-quit').onclick = () => { game.stop(); duel.stop(); };
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); if (cur().state !== 'play') startMode(mode); }
    if (e.key === 'd' || e.key === 'D') { if (duel.state === 'off') startMode('duel'); }
    if (e.key === 'b' || e.key === 'B') duel.setKeyBlock(true);      // なりすまし: Bをおしている間「うけ」
  });
  addEventListener('keyup', (e) => { if (e.key === 'b' || e.key === 'B') duel.setKeyBlock(false); });
  if (params.has('game')) startMode('game');
  if (params.has('duel')) startMode('duel');
  if (params.has('debug')) { window.__game = game; window.__duel = duel; window.__players = players; }
  // なりすましモード: マウスを剣のかわりにする（1人目の剣。iPhoneがなくても技を試せる）
  let mouse = params.has('mouse'), mx = 0, my = 0;
  const setMouse = (on) => { mouse = on; $('mouseBtn').textContent = on ? 'マウスで振る: オン' : 'マウスで振る: オフ'; };
  $('mouseBtn').onclick = () => setMouse(!mouse);
  setMouse(mouse);
  addEventListener('pointermove', (e) => { mx = (e.clientX / innerWidth) * 2 - 1; my = (e.clientY / innerHeight) * 2 - 1; });
  const mEuler = new THREE.Euler(), mQ = new THREE.Quaternion();

  let haveData = false, lastRx = 0, rxCount = 0, rxRate = 0;
  let intervals = [], prevArrive = 0;
  $('cal').onclick = () => Object.values(players).forEach((P) => P.calibrate());
  addEventListener('keydown', (e) => { if (e.key === 'c' || e.key === 'C') Object.values(players).forEach((P) => P.calibrate()); });

  const link = await connect({
    role: 'viewer',
    onStatus: (s) => { $('conn').textContent = s; },
    onMessage: (m) => {
      const id = String(m.p || '1');
      if (m.type === 'q') {
        const P = id === '2' ? ensureP2() : P1;
        if (mouse && id === '1') return;
        P.rawQ.set(m.q[0], m.q[1], m.q[2], m.q[3]);
        if (P.first) { P.first = false; P.calibrate(); }
        P.apply(); P.haveData = true;
        if (id === '1') {
          const now = performance.now();
          if (prevArrive) { intervals.push(now - prevArrive); if (intervals.length > 120) intervals.shift(); }
          prevArrive = now; lastRx = now; rxCount++; haveData = true;
        }
      } else if (m.type === 'ping') {
        link.send({ type: 'pong', id: m.id, t: m.t, p: id });
      } else if (m.type === 'cal') {
        const P = players[id];
        if (P && m.n !== P.lastCalN) { P.lastCalN = m.n; P.calibrate(); }
      }
    },
  });

  // 受信の数(1秒あたり)と、届く間隔のばらつき
  setInterval(() => { rxRate = rxCount; rxCount = 0; }, 1000);
  scene.onFrame = (dt, now) => {
    if (mouse) {   // マウス位置 → 剣の傾き（左右 = 横にたおす、上下 = 前後にたおす）
      const cl = (x, m) => Math.max(-m, Math.min(m, x));       // マウスは動ける幅がせまいので、大きめに倒れるようにする（スマホの振りに近い速さになる）
      mEuler.set(cl(-my * 2.6, 1.3), 0, cl(-mx * 3.2, 1.57), 'XYZ');
      mQ.setFromEuler(mEuler);
      scene.setTarget(mQ);
    }
    for (const P of Object.values(players)) P.fx.update(dt);
    game.update(dt); duel.update(dt);
    const fx = P1.fx;
    $('speed').textContent = `剣の速さ ${fx.omega.toFixed(1)}（最高 ${fx.peak.toFixed(1)}）  技のしきい値 ${fx.thresholds.join(' / ')}` + (players['2'] ? `  ／ 2人目 ${players['2'].fx.omega.toFixed(1)}` : '');
    if (params.has('demo') && !haveData && !mouse) {      // つなぐ前の見本のうごき
      const t = now / 1000;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 2) * 0.6, 0, Math.sin(t * 1.3) * 0.8));
      scene.setTarget(q);
    }
  };
  setInterval(() => {
    const age = haveData ? Math.round(performance.now() - lastRx) : null;
    const avg = intervals.length ? intervals.reduce((a, b) => a + b, 0) / intervals.length : 0;
    const jit = intervals.length ? Math.sqrt(intervals.reduce((a, b) => a + (b - avg) ** 2, 0) / intervals.length) : 0;
    $('stat').textContent = haveData
      ? `受信 ${rxRate}回/秒 ・ 間隔のばらつき ${jit.toFixed(0)}ms ・ 最後の受信 ${age}ms前`
      : 'iPhoneからのデータを待っています…';
  }, 250);
  document.title = title;
  $('title').textContent = title;
}
