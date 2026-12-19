// 画面(PC側)の共通ふるまい。つなぎ方(transport)は版ごとに差し替える。
import * as THREE from '../lib/three.module.js';
import { createScene } from './sword-scene.js';
import { yawOffsetFor } from './orientation.js';
import { createEffects } from './effects.js';
import { createGame } from './game.js';

export async function startViewer({ connect, title }) {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const scene = createScene($('c'));
  if (params.has('debug')) window.__sword = scene;
  if (params.has('smooth')) scene.setSmooth(Number(params.get('smooth')));

  const fx = createEffects(scene.scene, scene.sword, $('skill'), params);
  const game = createGame(scene.scene, {
    hud: $('gamehud'), hearts: $('g-hearts'), stage: $('g-stage'), score: $('g-score'), gauge: $('g-gauge'), gaugeWrap: $('g-gaugewrap'),
    msg: $('g-msg'), panel: $('g-panel'), panelText: $('g-paneltext'), flash: $('g-flash'),
  });
  fx.onSlash = (e) => game.slash(e);
  $('gameBtn').onclick = () => game.toggle();
  $('g-again').onclick = () => game.start();
  $('g-quit').onclick = () => game.stop();
  addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); game.state === 'play' ? 0 : game.start(); } });
  if (params.has('game')) game.start();
  if (params.has('debug')) window.__game = game;
  // なりすましモード: マウスを剣のかわりにする（iPhoneがなくても技を試せる）
  let mouse = params.has('mouse'), mx = 0, my = 0;
  const setMouse = (on) => { mouse = on; $('mouseBtn').textContent = on ? 'マウスで振る: オン' : 'マウスで振る: オフ'; };
  $('mouseBtn').onclick = () => setMouse(!mouse);
  setMouse(mouse);
  addEventListener('pointermove', (e) => { mx = (e.clientX / innerWidth) * 2 - 1; my = (e.clientY / innerHeight) * 2 - 1; });
  const mEuler = new THREE.Euler(), mQ = new THREE.Quaternion();

  const rawQ = new THREE.Quaternion();
  const yaw = new THREE.Quaternion();
  const out = new THREE.Quaternion();
  let haveData = false, lastRx = 0, rxCount = 0, rxRate = 0, lastCalN = -1, firstSample = true;
  let intervals = [], prevArrive = 0;

  function applyQ() { out.copy(yaw).multiply(rawQ); scene.setTarget(out); }
  function calibrate() { yaw.copy(yawOffsetFor(rawQ)); applyQ(); }
  $('cal').onclick = calibrate;
  addEventListener('keydown', (e) => { if (e.key === 'c' || e.key === 'C') calibrate(); });

  const link = await connect({
    role: 'viewer',
    onStatus: (s) => { $('conn').textContent = s; },
    onMessage: (m) => {
      if (m.type === 'q') {
        if (mouse) return;
        rawQ.set(m.q[0], m.q[1], m.q[2], m.q[3]);
        if (firstSample) { firstSample = false; calibrate(); }
        applyQ();
        const now = performance.now();
        if (prevArrive) { intervals.push(now - prevArrive); if (intervals.length > 120) intervals.shift(); }
        prevArrive = now; lastRx = now; rxCount++; haveData = true;
      } else if (m.type === 'ping') {
        link.send({ type: 'pong', id: m.id, t: m.t });
      } else if (m.type === 'cal') {
        if (m.n !== lastCalN) { lastCalN = m.n; calibrate(); }
      }
    },
  });

  // 受信の数(1秒あたり)と、届く間隔のばらつき
  setInterval(() => { rxRate = rxCount; rxCount = 0; }, 1000);
  scene.onFrame = (dt, now) => {
    if (mouse) {   // マウス位置 → 剣の傾き（左右 = 横にたおす、上下 = 前後にたおす）
      mEuler.set(-my * 1.3, 0, -mx * 1.6, 'XYZ');
      mQ.setFromEuler(mEuler);
      scene.setTarget(mQ);
    }
    fx.update(dt);
    game.update(dt);
    $('speed').textContent = `剣の速さ ${fx.omega.toFixed(1)}（最高 ${fx.peak.toFixed(1)}）  技のしきい値 ${fx.thresholds.join(' / ')}`;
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
