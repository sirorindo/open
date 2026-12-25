// ガンサヴァイヴ：起動・画質・ゲームの流れ・画面表示・ねらいの手助け
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { World } from './world.js';
import { Input, BTN } from './input.js';
import { TouchPad } from './touch.js';
import { Player } from './player.js';
import { Weapon, MACHINE_GUN, GUNS } from './weapon.js';
import { Enemies } from './enemies.js';
import { Mission, WAVES } from './mission.js';
import { FX } from './fx.js';
import { Sfx } from './audio.js';
import { Hud } from './hud.js';

const DEG = Math.PI / 180;
const $ = (id) => document.getElementById(id);

// ---------- 設定（その端末に保存） ----------
const SETTINGS_KEY = 'gunSurvive.settings.v1';
const coarse = matchMedia('(pointer: coarse)').matches; // 指が主の機器（iPad・スマホ）
const settings = { quality: coarse ? 'low' : 'high', fps: 'off', sens: '1', assist: 'on', sound: 'on' };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) { /* 保存できない環境 */ }
const params = new URLSearchParams(location.search);
if (params.get('q') === 'low' || params.get('q') === 'high') settings.quality = params.get('q');
if (params.get('fps') === '0') settings.fps = 'off';
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* 無視 */ } }

// 指の操作の設定は別のキーに（上の5項目の形は変えない）
const TOUCH_KEY = 'gunSurvive.touch.v1';
const touchSet = { auto: 'on' };
try { const v = JSON.parse(localStorage.getItem(TOUCH_KEY) || '{}'); if (v && v.auto === 'off') touchSet.auto = 'off'; } catch (e) { /* 保存できない環境 */ }
function saveTouchSet() { try { localStorage.setItem(TOUCH_KEY, JSON.stringify(touchSet)); } catch (e) { /* 無視 */ } }

// ミッションの記録も別のキーに
const MISSION_KEY = 'gunSurvive.mission.v1';
const rec = { gun: 'mg', level: 'easy', best: {} }; // best[level] = { stars, time }
try {
  const v = JSON.parse(localStorage.getItem(MISSION_KEY) || '{}');
  if (v && GUNS[v.gun]) rec.gun = v.gun;
  if (v && v.level === 'normal') rec.level = 'normal';
  for (const k of ['easy', 'normal']) { const b = v && v.best && v.best[k]; if (b && b.stars >= 1 && b.stars <= 3 && b.time > 0) rec.best[k] = { stars: b.stars | 0, time: +b.time }; }
} catch (e) { /* 保存できない環境 */ }
function saveRec() { try { localStorage.setItem(MISSION_KEY, JSON.stringify(rec)); } catch (e) { /* 無視 */ } }

// ---------- 描画のしたく ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false; // 1フレームぶんの描画回数を数える（ポストプロセスの分もふくめて）

const scene = new THREE.Scene();
const SKY_TOP = new THREE.Color(0x3f7fcf), SKY_HORIZON = new THREE.Color(0xf3d2a6), SEA_HAZE = new THREE.Color(0x9fb4c0);
scene.fog = new THREE.Fog(0xcbd3d6, 70, 330);
const sunDir = new THREE.Vector3(-0.55, 0.42, 0.72).normalize();

// 空（グラデーションと太陽）
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: SKY_TOP }, horizon: { value: SKY_HORIZON }, below: { value: SEA_HAZE }, sun: { value: sunDir } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.9999; }',
  fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 below; uniform vec3 sun; varying vec3 vDir;
    void main(){ vec3 d = normalize(vDir); float h = d.y;
      vec3 c = h > 0.0 ? mix(horizon, top, pow(min(1.0, h * 1.6), 0.6)) : mix(horizon, below, min(1.0, -h * 6.0));
      float s = max(dot(d, sun), 0.0);
      c += vec3(1.0, 0.8, 0.55) * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.35);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), skyMat);
sky.frustumCulled = false; sky.renderOrder = -1;
scene.add(sky);

// 光
const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x6b5a48, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe0b8, 2.6);
sun.position.copy(sunDir).multiplyScalar(120);
sun.target.position.set(0, 0, 0);
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = -72; sc.right = 72; sc.top = 72; sc.bottom = -72; sc.near = 20; sc.far = 260;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// 映りこみ用の環境（空の色をうすく）
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat.clone());
  envSky.material.uniforms.sun.value = sunDir;
  envScene.add(envSky);
  scene.environment = pmrem.fromScene(envScene, 0.03).texture;
  scene.environmentIntensity = 0.7;
  pmrem.dispose();
}

const camera = new THREE.PerspectiveCamera(70, 1, 0.03, 900);
scene.add(camera);

// ---------- ゲームの部品 ----------
const world = new World(scene);
const input = new Input(canvas);
const touch = new TouchPad(input);
input.touch = touch;
const player = new Player(world);
const fx = new FX(scene, world);
const sfx = new Sfx();
const enemies = new Enemies(scene, world, fx, sfx);
const weapon = new Weapon(camera, MACHINE_GUN);
const hud = new Hud();
const mission = new Mission(scene, world, fx, sfx, enemies);

// 無線やぐらの赤いまたたき
const blink = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.5, 0.3), toneMapped: false }));
if (world.blinkPos) { blink.position.copy(world.blinkPos); scene.add(blink); }

// ---------- 画質 ----------
let composer = null, bloomPass = null, usePost = false;
function buildComposer() {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.55, 0.35, 0.92);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}
function applyQuality() {
  const high = settings.quality === 'high';
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(high ? Math.min(dpr, 1.5) : Math.min(dpr, 1));
  renderer.shadowMap.enabled = high;
  sun.castShadow = high;
  weapon.setQuality(high);
  // 影の有り無しを変えたら材質を作りなおす
  scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.needsUpdate = true; } });
  usePost = high;
  resize();
  document.querySelectorAll('[data-set="quality"]').forEach((b) => b.classList.toggle('on', b.dataset.val === settings.quality));
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  baseFov = fovFor(camera.aspect);
  camera.updateProjectionMatrix();
  if (usePost) {
    if (!composer) buildComposer();
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    bloomPass.resolution.set(size.x / 2, size.y / 2);
  }
}
// 横の見える広さを ほぼ一定に（縦向きでも見やすく）
let baseFov = 70;
function fovFor(aspect) {
  const hFov = 92 * DEG;
  const v = 2 * Math.atan(Math.tan(hFov / 2) / aspect) / DEG;
  return Math.max(58, Math.min(88, v));
}
window.addEventListener('resize', resize);

// ---------- ゲームの流れ ----------
let state = 'title'; // title | pick | play | pause | settings | result
let mode = 'free';   // free（27たいの たんけん）| mission（5ウェーブ）
let runLevel = 'easy', fromWave = 0, helped = false, tries = 0, lostRun = false; // helped：とちゅうから つづけた、tries：つづけた回数
let settingsFrom = 'title';
let playTime = 0, kills = 0, shots = 0, hits = 0;
let clearT = 0; // ぜんぶ倒してからの時間

function newGame() {
  player.reset();
  weapon.reset();
  hud.cardOff(); $('tJump').classList.remove('call');
  document.body.classList.toggle('mission', mode === 'mission');
  if (mode === 'mission') { weapon.setGun(rec.gun, true); weapon.fillAll(); }
  else { mission.stop(); weapon.setGun('mg', true); weapon.fillAll(); enemies.reset(); }
  hud.gun(weapon.cfg.id);
  fx.clear();
  playTime = 0; kills = 0; shots = 0; hits = 0; clearT = 0;
  hud.clearVignette();
  weapon.shotCount = 0;
  touch.reset(); auto.t = 0; auto.hold = 0; plinks = 0;
  lostRun = false;
  if (mode === 'mission') { helped = false; tries = 0; runLevel = rec.level; fromWave = 0; mission.start(runLevel, 0, player); }
  else hud.setEnemies(enemies.alive);
}
// たおれたウェーブから もういちど（たおした数と じかんは つづける）
function retryWave() {
  const n = tries + 1, w = fromWave, k = kills, t = playTime, s = shots, h = hits, g = weapon.cfg.id;
  newGame();
  weapon.setGun(g, true); hud.gun(g);
  kills = k; playTime = t; shots = s; hits = h; helped = true; fromWave = w;
  tries = n; mission.start(runLevel, w, player, Math.pow(0.7, n)); // つづけるたびに 受けるダメージを へらす
}
function openPick() {
  state = 'pick'; showSheet('pick'); drawPick(); sfx.ui();
}
function drawPick() {
  document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('on', b.dataset.level === rec.level));
  document.querySelectorAll('[data-gun]').forEach((b) => b.classList.toggle('last', b.dataset.gun === rec.gun));
  const b = rec.best[rec.level];
  $('pickBest').innerHTML = b ? `さいこう <b>${'★'.repeat(b.stars)}<i>${'★'.repeat(3 - b.stars)}</i></b> ${clock(b.time)}` : '5つの ウェーブを のりこえよう！';
}
const clock = (s) => (s >= 60 ? `${Math.floor(s / 60)}ふん ` : '') + `${Math.floor(s % 60)}びょう`;
function swapGun() {
  const ids = Object.keys(GUNS), id = ids[(ids.indexOf(weapon.cfg.id) + 1) % ids.length];
  weapon.setGun(id); hud.gun(id); sfx.swap(); hud.toastMsg(GUNS[id].name, 0.9);
}

function showSheet(id) {
  for (const s of ['title', 'pick', 'pause', 'settings', 'result']) $(s).hidden = s !== id;
  menu.focusFirst(id ? $(id) : null);
}

function startPlay() {
  sfx.unlock();
  sfx.start();
  state = 'play';
  showSheet(null);
  $('hud').hidden = false;
  input.requestLock();
}
function pauseGame() {
  if (state !== 'play') return;
  state = 'pause';
  touch.releaseAll();
  showSheet('pause');
  input.exitLock();
}
function openSettings(from) {
  settingsFrom = from;
  state = 'settings';
  showSheet('settings');
  refreshSettingButtons();
}
function closeSettings() {
  state = settingsFrom;
  showSheet(settingsFrom);
}
function toTitle() {
  state = 'title'; mode = 'free';
  $('hud').hidden = true;
  showSheet('title');
  input.exitLock();
  newGame();
}
function endGame(win) {
  state = 'result';
  hud.clearVignette();
  input.exitLock();
  touch.releaseAll();
  $('hud').hidden = true; touch.show(false);
  if (mode === 'mission') return endMission(win);
  $('result').classList.remove('mis'); $('againTxt').textContent = 'もういちど';
  const left = enemies.alive;
  $('resultTitle').textContent = win ? 'ぜんぶ たおした！' : 'ナイス ファイト！';
  const acc = shots ? Math.round((hits / shots) * 100) : 0;
  $('resultText').textContent = win ? 'しまを まもったよ！ すごい！' : `あと ${left}たい！ もういっかい やってみよう`;
  // 数字は 0 から数え上げる（updateResult が進める）
  result.t = 0; result.shown = -1; result.goal = [kills, playTime, acc];
  $('result').classList.toggle('win', win);
  $('confetti').innerHTML = win ? confettiHtml() : '';
  showSheet('result');
  if (win) sfx.clear(); else sfx.lose();
}
// ミッションの けっか：★は クリア・たおれずに・はやい
const FAST = 180;
function endMission(win) {
  const w = mission.wave, acc = shots ? Math.round((hits / shots) * 100) : 0;
  fromWave = win ? 0 : w; lostRun = !win; // ウェーブ1で たおれても「つづき」（受けるダメージが へる）
  mission.phase = 'done'; hud.cardOff();
  const got = [win, win && !helped, win && playTime <= FAST], n = got.filter(Boolean).length;
  const old = rec.best[runLevel];
  const best = win && (!old || n > old.stars || (n === old.stars && playTime < old.time));
  if (best) { rec.best[runLevel] = { stars: n, time: Math.round(playTime * 10) / 10 }; }
  rec.gun = weapon.cfg.id; saveRec();
  $('resultTitle').textContent = win ? 'ミッション クリア！' : 'ナイス ファイト！';
  $('resultText').textContent = win ? (best && old ? 'さいこう きろく！' : 'クレーンロボを やっつけた！') : `ウェーブ ${w + 1} まで いったよ！ つづきから できるよ`;
  $('againTxt').textContent = win ? 'もういちど' : `ウェーブ ${w + 1} から`;
  document.querySelectorAll('#stars > div').forEach((d, i) => { d.classList.remove('got'); d.dataset.got = got[i] ? 1 : ''; });
  result.t = 0; result.shown = -1; result.star = 0; result.goal = [kills, playTime, acc];
  $('result').classList.toggle('win', win); $('result').classList.toggle('mis', win);
  $('confetti').innerHTML = win ? confettiHtml() : '';
  showSheet('result');
  if (win) sfx.clear(); else sfx.lose();
}
const result = { t: 0, shown: -1, goal: [0, 0, 0] };
function confettiHtml() {
  const cols = ['#ffe27a', '#6ff0ff', '#ff7a4a', '#fff', '#8dffab'];
  let h = '';
  for (let i = 0; i < 36; i++) h += `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${cols[i % 5]};--d:${(Math.random() * 1.2).toFixed(2)}s;--x:${((Math.random() - 0.5) * 160).toFixed(0)}px"></i>`;
  return h;
}
function updateResult(dt) {
  result.t += dt;
  // ★を 1つずつ
  if (mode === 'mission' && result.star < 3 && result.t > 1.3 + result.star * 0.4) {
    const d = document.querySelectorAll('#stars > div')[result.star];
    if (d.dataset.got) { d.classList.add('got'); sfx.star(result.star); }
    result.star++;
  }
  const k = Math.min(1, Math.max(0, (result.t - 0.35) / 0.9));
  if (k === result.shown) return;
  const step = Math.floor(k * 9), was = Math.floor(Math.max(0, result.shown) * 9);
  result.shown = k;
  const [n, sec, acc] = result.goal;
  $('rKills').textContent = Math.round(n * k); $('rTime').textContent = Math.round(sec * k); $('rAcc').textContent = Math.round(acc * k);
  if (step !== was) sfx.tick();
}

const NAMES = { drone: 'ドローン やった！', roller: 'ころころロボ やった！', shield: 'たてロボ やった！' };
let plinks = 0;
mission.onCard = (w, i) => { hud.card(w, i, WAVES.length); hud.setWave(i, WAVES.length, mission.left, mission.boss, mission.bossWave); };
mission.onClear = () => {
  player.hp = player.maxHp; weapon.fillAll(); fromWave = mission.wave + 1;
  hud.toastMsg('ウェーブ クリア！', 1.7);
  const p = { x: player.pos.x, y: 0.3, z: player.pos.z };
  for (let k = 0; k < 26; k++) { const a = (k / 26) * Math.PI * 2; fx.emit({ x: p.x + Math.cos(a) * 2, y: 0.3, z: p.z + Math.sin(a) * 2, vx: Math.cos(a) * 3, vy: 3 + Math.random() * 2, vz: Math.sin(a) * 3, r: 0.4, g: 1, b: 0.7, i: 2.6, w: 0.14, st: 0.08, life: 1, drag: 1.4, shrink: 1 }); }
};
mission.onWin = () => endGame(true);
mission.onHurt = (n) => enemies.onPlayerHit(n);
mission.onHint = (kind, sec) => {
  if (kind === 'stomp') { hud.toastMsg('ジャンプで よけて！', sec + 0.9); $('tJump').classList.add('call'); jumpCall = sec + 1.6; }
  if (kind === 'jumped') hud.toastMsg('うまい！', 0.8);
  if (kind === 'break') hud.toastMsg('うでが とれた！', 1.6);
  if (kind === 'core') hud.toastMsg('むねが ひらいた！', 1.8);
};
let jumpCall = 0;

enemies.onKill = (e) => {
  kills++;
  if (mode === 'mission') { hud.killPop(); hud.toastMsg(NAMES[e.kind] || 'やった！', 0.8); input.rumble(0.6, 0.8, 140); return; }
  hud.setEnemies(enemies.alive);
  hud.killPop();
  if (enemies.alive === 0) {
    // さいごの1体：目の前に 光がひろがる
    hud.toastMsg('ぜんぶ やっつけた！', 1.2);
    const c = { x: player.eyePos.x - Math.sin(player.yaw) * 5, y: player.eyePos.y + 0.4, z: player.eyePos.z - Math.cos(player.yaw) * 5 };
    fx.glow(c, { r: 1, g: 0.8, b: 0.3 }, 30, 5); fx.glow(c, { r: 0.4, g: 0.9, b: 1 }, 30, 5);
  } else hud.toastMsg(e.kind === 'drone' ? 'ドローン やった！' : 'まとに めいちゅう！', 0.9);
  input.rumble(0.6, 0.8, 140);
};
enemies.onPlayerHit = (n, e) => {
  if (state !== 'play') return;
  if (mode === 'mission' && e) n *= mission.lv.hurt; // ドローンの体当たり
  player.damage(n);
  sfx.hurt();
  input.rumble(1.0, 0.4, 220);
  if (player.hp <= 0) endGame(false);
};

// ---------- メニュー（コントローラでも動かせる） ----------
const menu = {
  sheet: null, idx: 0, repeat: 0,
  items() { return this.sheet ? [...this.sheet.querySelectorAll('button')].filter((b) => b.offsetParent !== null) : []; },
  focusFirst(sheet) {
    this.sheet = sheet; this.idx = 0;
    const items = this.items();
    // 設定画面は「今えらばれているもの」ではなく最初の行から
    this.mark(items);
  },
  mark(items) {
    items.forEach((b, i) => b.classList.toggle('focus', i === this.idx && input.lastDevice === 'pad'));
  },
  update(dt) {
    if (!this.sheet) return;
    const m = input.readMenu();
    const items = this.items();
    if (!items.length) return;
    let move = 0;
    if (m.up || m.left) move = -1;
    if (m.down || m.right) move = 1;
    // スティックはくり返しをまびく
    this.repeat -= dt;
    if (!move && Math.abs(m.stickY) > 0.6 && this.repeat <= 0) { move = m.stickY > 0 ? 1 : -1; this.repeat = 0.22; }
    if (!move && Math.abs(m.stickX) > 0.6 && this.repeat <= 0) { move = m.stickX > 0 ? 1 : -1; this.repeat = 0.22; }
    if (Math.abs(m.stickY) < 0.3 && Math.abs(m.stickX) < 0.3) this.repeat = 0;
    if (move) { this.idx = (this.idx + move + items.length) % items.length; sfx.ui(); }
    this.mark(items);
    if (input.btnPressed(BTN.A)) { items[this.idx].click(); }
    if (input.btnPressed(BTN.B)) {
      if (state === 'settings') closeSettings();
      else if (state === 'pause') resume();
      else if (state === 'pick') $('pickBack').click();
    }
    if (m.menu) {
      if (state === 'pause') resume();
      else if (state === 'settings') closeSettings();
    }
  },
};
function resume() { state = 'play'; showSheet(null); input.requestLock(); }

// ボタン
$('startBtn').addEventListener('click', () => { startPlay(); });
$('missionBtn').addEventListener('click', openPick);
$('pickBack').addEventListener('click', () => { state = 'title'; showSheet('title'); sfx.ui(); });
document.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => { rec.level = b.dataset.level; saveRec(); drawPick(); sfx.ui(); }));
document.querySelectorAll('[data-gun]').forEach((b) => b.addEventListener('click', () => { rec.gun = b.dataset.gun; saveRec(); mode = 'mission'; newGame(); startPlay(); }));
$('resumeBtn').addEventListener('click', resume);
$('restartBtn').addEventListener('click', () => { newGame(); startPlay(); });
$('toTitleBtn').addEventListener('click', toTitle);
// けっかが出た直後は、遊んでいた指の つづきのタップを受けない
$('againBtn').addEventListener('click', () => { if (result.t < 0.6) return; if (mode === 'mission' && lostRun) retryWave(); else newGame(); startPlay(); });
$('resultTitleBtn').addEventListener('click', () => { if (result.t >= 0.6) toTitle(); });
$('settingsBack').addEventListener('click', closeSettings);
$('menuBtn').addEventListener('click', () => { if (state === 'play') pauseGame(); });
document.querySelectorAll('[data-open="settings"]').forEach((b) => b.addEventListener('click', () => openSettings(state)));
document.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => {
  settings[b.dataset.set] = b.dataset.val;
  saveSettings();
  if (b.dataset.set === 'quality') applyQuality();
  if (b.dataset.set === 'fps') $('fps').hidden = settings.fps !== 'on';
  if (b.dataset.set === 'sound') applySound();
  refreshSettingButtons();
  sfx.ui();
}));
document.querySelectorAll('[data-tset]').forEach((b) => b.addEventListener('click', () => {
  touchSet[b.dataset.tset] = b.dataset.val;
  saveTouchSet(); refreshSettingButtons(); sfx.ui();
}));
// 消音ボタン（設定の「おと」と同じもの）
function applySound() {
  const on = settings.sound === 'on';
  sfx.setEnabled(on);
  $('muteBtn').textContent = on ? '🔊' : '🔇';
  $('muteBtn').setAttribute('aria-label', on ? 'おとを けす' : 'おとを だす');
}
$('muteBtn').addEventListener('click', (e) => {
  settings.sound = settings.sound === 'on' ? 'off' : 'on';
  saveSettings(); applySound(); refreshSettingButtons(); sfx.ui();
  e.currentTarget.blur(); // スペースキーのジャンプで押されないように
});
// 画面がかくれたら：一時停止して音も止める
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); sfx.setHidden(document.hidden); });
function refreshSettingButtons() {
  document.querySelectorAll('[data-tset]').forEach((b) => b.classList.toggle('on', touchSet[b.dataset.tset] === b.dataset.val));
  document.querySelectorAll('[data-set]').forEach((b) => b.classList.toggle('on', settings[b.dataset.set] === b.dataset.val));
}
// どこかをさわったら音を使えるように（iPad）
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(ev, () => sfx.unlock(), { passive: true });
// PC：マウスのロックが外れたら一時停止
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && input.lastDevice === 'mouse') pauseGame(); });
// 遊んでいる最中に画面をクリックしたらロックしなおす
canvas.addEventListener('click', () => { if (state === 'play' && !input.locked && input.lastDevice !== 'touch') input.requestLock(); });
input.onPadChange = (pad) => {
  const el = $('padStatus');
  el.hidden = !pad;
  if (pad) el.textContent = 'コントローラも つかえるよ！';
};

// ---------- ねらいの手助け（コントローラと指のとき） ----------
const auto = { t: 0, hold: 0 }; // おまかせ しゃげき：照準が乗っている時間と、撃ちつづける のこり時間
const aim = { snapT: 0, snapTarget: null, prevAds: false, onTarget: false };
const _cp = new THREE.Vector3(), _cf = new THREE.Vector3(), _to = new THREE.Vector3();
// 照準のまわりで一番ねらいやすい敵をさがす
function findAimTarget(maxDeg) {
  camera.getWorldPosition(_cp);
  _cf.set(-Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), -Math.cos(player.yaw) * Math.cos(player.pitch));
  let best = null, bestScore = Infinity;
  for (const e of enemies.list) {
    if (!e.alive || e.noAim) continue;
    _to.subVectors(e.center, _cp);
    const dist = _to.length();
    if (dist > 70 || dist < 0.5) continue;
    _to.divideScalar(dist);
    const ang = Math.acos(Math.max(-1, Math.min(1, _to.dot(_cf))));
    const angR = Math.atan(e.radius / dist);
    const lim = maxDeg * DEG + angR;
    if (ang > lim) continue;
    const score = (ang - angR * 0.8) + dist * 0.0015;
    if (score >= bestScore) continue;
    if (world.raycast(_cp, _to, dist - e.radius)) continue; // 見えない敵には効かない
    bestScore = score;
    best = { e, ang, angR, dist, yaw: Math.atan2(-_to.x, -_to.z), pitch: Math.asin(_to.y) };
  }
  return best;
}
function nearestFoe() {
  let best = null, bd = 1e9;
  for (const e of enemies.list) { if (!e.alive || e.noAim || e.small) continue; const d = e.center.distanceToSquared(player.eyePos); if (d < bd) { bd = d; best = e; } }
  return best;
}
function wrapAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

function updateLook(dt, inp) {
  const sens = parseFloat(settings.sens) || 1;
  const ads = weapon.adsT;
  const isTouch = touch.shown;
  const autoOn = isTouch && touchSet.auto === 'on';
  const assistOn = settings.assist === 'on' && input.lastDevice === 'pad';
  let friction = 1;
  let tgt = null;
  if (assistOn) {
    tgt = findAimTarget(ads > 0.5 ? 6 : 4);
    if (tgt) {
      // 敵の近くでは照準が遅くなる
      const zone = tgt.angR + (ads > 0.5 ? 3.2 : 2.4) * DEG;
      if (tgt.ang < zone) {
        const k = 1 - tgt.ang / zone;
        friction = 1 - k * (ads > 0.5 ? 0.6 : 0.45);
      }
    }
    // 覗き込んだ瞬間に吸い付く
    const adsNow = inp.ads;
    if (adsNow && !aim.prevAds) {
      const s = findAimTarget(9);
      if (s) { aim.snapTarget = s.e; aim.snapT = 0.16; }
    }
    aim.prevAds = adsNow;
  } else aim.prevAds = inp.ads;

  // 指：敵の近くで おそくなり、ゆびで大きく なぞっていなければ ゆっくり吸い寄せる
  if (isTouch) {
    const near = findAimTarget(autoOn ? 16 : ads > 0.5 ? 9 : 7);
    if (near && settings.assist === 'on') {
      const zone = near.angR + 5 * DEG;
      if (near.ang < zone) friction = 1 - (1 - near.ang / zone) * 0.45;
      const busy = touch.held || inp.fire || Math.hypot(inp.moveX, inp.moveY) > 0.1;
      if (busy && touch.dragPx < 5) {
        const k = 1 - Math.exp(-dt * (autoOn ? 9 : 3));
        player.turn(wrapAngle(near.yaw - player.yaw) * k, (near.pitch - player.pitch) * k);
      }
    }
    tgt = near;
    if (autoOn) {
      // 0.12 秒ねらいが合ったら撃つ（34m まで。遠い敵には 近づく）。外れても少しだけ撃ちつづける
      const on = near && near.dist < weapon.cfg.auto && near.ang < near.angR * 1.15 + 1.5 * DEG;
      auto.t = on ? auto.t + dt : 0;
      if (auto.t > 0.12) auto.hold = 0.12; else auto.hold = Math.max(0, auto.hold - dt);
      if (auto.hold > 0) inp.fire = true;
      if (weapon.ammo === 0) inp.reload = true;
      // ひだりの指だけでも まがれる・見上げられる（右の指を使っている間は しない）
      // ミッションの「やさしい」：右の指を しばらく使わなければ、近い敵のほうへ ゆっくり向く
      aim.idle = touch.held ? 0 : (aim.idle || 0) + dt;
      const help = mode === 'mission' && runLevel === 'easy' && !near && aim.idle > 0.9 && mission.phase === 'fight' ? nearestFoe() : null;
      if (help) { const a = wrapAngle(Math.atan2(-(help.center.x - player.pos.x), -(help.center.z - player.pos.z)) - player.yaw), m = 1.9 * dt; player.turn(Math.max(-m, Math.min(m, a)), -player.pitch * Math.min(1, dt * 1.5)); }
      else if (!touch.held && !near && Math.abs(inp.moveX) > 0.3) player.turn(-inp.moveX * 1.5 * dt, -player.pitch * Math.min(1, dt * 1.5));
    }
    if (inp.fire) { inp.sprintHold = false; player.cancelSprint(); }
  }

  // マウス・なぞり
  const mk = 0.0022 * sens * (1 - ads * 0.45) * (isTouch ? friction : 1);
  if (inp.mouseX || inp.mouseY) player.turn(-inp.mouseX * mk, -inp.mouseY * mk);
  // 右スティック（下に倒すと下を向く）
  if (inp.stickMag > 0) {
    const yawRate = 3.4 * sens * (1 - ads * 0.5) * friction;
    const pitchRate = 2.3 * sens * (1 - ads * 0.5) * friction;
    // 端まで倒し続けると少し速くなる
    aim.boost = inp.stickMag > 0.95 && Math.abs(inp.stickX) > 0.8 ? Math.min(1, (aim.boost || 0) + dt * 2.5) : 0;
    const boost = 1 + (aim.boost || 0) * 0.5 * (1 - ads);
    player.turn(-inp.stickX * yawRate * boost * dt, -inp.stickY * pitchRate * dt);
  } else aim.boost = 0;

  // 吸い付き：覗き込みの最初の一瞬だけ、敵の方へ寄せる
  if (aim.snapT > 0 && aim.snapTarget && aim.snapTarget.alive) {
    aim.snapT -= dt;
    camera.getWorldPosition(_cp);
    _to.subVectors(aim.snapTarget.center, _cp).normalize();
    const ty = Math.atan2(-_to.x, -_to.z), tp = Math.asin(_to.y);
    const k = Math.min(1, dt * 16);
    player.turn(wrapAngle(ty - player.yaw) * k, (tp - player.pitch) * k);
  } else aim.snapT = 0;
  // 覗き込み中、動いている敵にゆるくついていく（スティックか移動の入力があるときだけ）
  if (assistOn && tgt && ads > 0.5 && aim.snapT <= 0 && (inp.stickMag > 0 || Math.hypot(inp.moveX, inp.moveY) > 0.2) && tgt.ang < tgt.angR + 4 * DEG) {
    const k = Math.min(1, dt * 2.6);
    player.turn(wrapAngle(tgt.yaw - player.yaw) * k, (tgt.pitch - player.pitch) * k);
  }
  aim.onTarget = !!(tgt && tgt.ang < tgt.angR);
}

// ---------- 毎フレーム ----------
let last = performance.now();
const perf = { frames: 0, acc: 0, fps: 0, ms: 0, msAcc: 0, worst: 0 };

function update(dt) {
  // ボスを たおした瞬間だけ ゆっくり
  if (state === 'play' && mission.slow > 0) { mission.slow -= dt; dt *= 0.35; }
  input.poll();
  touch.show(state === 'play' && (input.lastDevice === 'touch' || (input.lastDevice === 'none' && coarse)));
  weapon.root.visible = state === 'play' || state === 'pause' || state === 'settings' && settingsFrom === 'pause';
  if (state === 'play') {
    const inp = input.read();
    if (inp.menu) { pauseGame(); input.endFrame(); return; }
    if (inp.fpsToggle) { settings.fps = settings.fps === 'on' ? 'off' : 'on'; $('fps').hidden = settings.fps !== 'on'; saveSettings(); }
    playTime += dt;
    player.lookDelta.set(0, 0);
    if (mode === 'mission') {
      if (inp.swap) swapGun();
      if (jumpCall > 0) { jumpCall -= dt; if (jumpCall <= 0) $('tJump').classList.remove('call'); }
    }
    updateLook(dt, inp);
    updateGuide(dt, inp);
    player.update(dt, inp, { ads: inp.ads && !player.sprinting });
    for (const ev of player.events) {
      if (ev === 'step') sfx.step(player.sprinting);
      if (ev === 'jump') sfx.jump();
      if (ev === 'land') { sfx.land(); input.rumble(0.3, 0.1, 80); }
    }
    if (mode === 'mission') mission.hold(player);
    player.applyCamera(camera);
    if (mission.shakeT > 0) { mission.shakeT = Math.max(0, mission.shakeT - dt * 1.6); if (!hud.calm) { const k = mission.shakeT * 0.012; camera.rotation.x += (Math.random() - 0.5) * k; camera.rotation.y += (Math.random() - 0.5) * k; } }
    camera.updateMatrixWorld(true);
    const before = weapon.shotCount;
    weapon.update(dt, {
      inp, player, world, enemies, fx, sfx,
      onHit: (e, killed, first) => {
        if (e.blocked) { if (e.kind === 'boss' && e.alive && jumpCall <= 0 && ++plinks % 14 === 6) hud.toastMsg('きいろを ねらって！', 1.2); return; }
        if (first && !e.small) hits++;
        hud.hitMarker(killed);
      },
      rumble: (a, b, ms) => input.rumble(a, b, ms),
    });
    shots += weapon.shotCount - before;
    enemies.update(dt, player);
    if (mode === 'mission' && state === 'play') { mission.update(dt, player); if (state === 'play') hud.setWave(mission.wave, WAVES.length, mission.left, mission.boss, mission.bossWave); }
    sfx.setHum(enemies.nearestDroneDist(player.eyePos), enemies.alive);
    // 視野（覗き込みで せまく）
    const fov = baseFov * (1 + (weapon.cfg.adsFov - 1) * weapon.adsT) * (1 + weapon.sprintT * 0.06);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    hud.update(dt, { player, weapon, camera, onTarget: aim.onTarget, ads: weapon.adsT });
    hud.updateMarkers(enemies, camera, player.eyePos);
    // さいごの1体のあと 0.9 秒で結果へ（一時停止しても、つづければ進む）
    if (mode === 'free' && state === 'play' && enemies.alive === 0) { clearT += dt; if (clearT >= 0.9) endGame(true); }
  } else {
    menu.update(dt);
    if (state === 'result') updateResult(dt);
    sfx.setHum(99, 0);
    // タイトルでは島をゆっくり見回す
    if (state === 'title' || state === 'pick') {
      const t = performance.now() / 1000;
      camera.position.set(Math.sin(t * 0.05) * 30, 14, 46 + Math.cos(t * 0.05) * 8);
      camera.lookAt(0, 3, -8);
      enemies.update(dt, player);
    }
  }
  fx.update(dt);
  blink.visible = Math.sin(performance.now() / 1000 * 3) > 0.2;
  input.endFrame();
}

// 指の操作の案内：じっさいに動かすと消える
function updateGuide(dt, inp) {
  if (!touch.shown) return;
  touch.moved += Math.hypot(inp.moveX, inp.moveY) * dt;
  const m = touch.moved > 0.5, l = touch.looked > 90;
  if (m !== guide.m) { guide.m = m; $('guideMove').classList.toggle('done', m); }
  if (l !== guide.l) { guide.l = l; $('guideLook').classList.toggle('done', l); }
}
const guide = { m: false, l: false };
let lastDraw = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.05, Math.max(0, raw));
  const t0 = performance.now();
  renderer.info.reset();
  update(dt);
  // 止まった画面では描く回数をへらす（電池と熱のため）
  const gap = state === 'play' ? 0 : state === 'title' || state === 'pick' ? 30 : state === 'result' && result.t < 2 ? 0 : 200;
  if (now - lastDraw >= gap) {
    lastDraw = now;
    if (usePost && composer) composer.render(dt); else renderer.render(scene, camera);
  }
  // fps の表示
  perf.frames++; perf.acc += raw; perf.msAcc += performance.now() - t0; perf.worst = Math.max(perf.worst, raw);
  if (perf.acc >= 0.5) {
    perf.fps = perf.frames / perf.acc; perf.ms = perf.msAcc / perf.frames;
    if (settings.fps === 'on') {
      const info = renderer.info.render;
      $('fps').textContent = `${perf.fps.toFixed(0)} fps  (最悪 ${(perf.worst * 1000).toFixed(0)}ms)\nCPU ${perf.ms.toFixed(1)}ms  描画 ${info.calls}回\nえ ${settings.quality === 'high' ? 'きれい' : 'かるい'}  ${renderer.getPixelRatio().toFixed(2)}x`;
    }
    perf.frames = 0; perf.acc = 0; perf.msAcc = 0; perf.worst = 0;
  }
}

// ---------- 起動 ----------
$('fps').hidden = settings.fps !== 'on';
applySound();
refreshSettingButtons();
applyQuality();
newGame();
showSheet('title');
window.__gsBoot = true;
$('startBtn').disabled = false; $('missionBtn').disabled = false; $('missionTxt').textContent = 'ミッション';
requestAnimationFrame((t) => { last = t; frame(t); });

// 確かめ用（Playwright などから見る）
window.__gs = {
  get state() { return state; }, player, weapon, enemies, world, fx, input, camera, renderer, settings, perf,
  touch, touchSet, hud, mission, rec, get mode() { return mode; }, swapGun, startPlay, newGame, applyQuality, pauseGame, resume, aim, findAimTarget,
  // 決まった刻みでゲームを進める（描画なし）。テスト用
  simulate(dt, n = 1) { for (let i = 0; i < n; i++) update(dt); },
};
