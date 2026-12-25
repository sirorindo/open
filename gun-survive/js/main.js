// ガンサヴァイヴ 段階1：起動・画質・ゲームの流れ・画面表示・ねらいの手助け
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { World } from './world.js';
import { Input, BTN } from './input.js';
import { Player } from './player.js';
import { Weapon, MACHINE_GUN } from './weapon.js';
import { Enemies } from './enemies.js';
import { FX } from './fx.js';
import { Sfx } from './audio.js';
import { Hud } from './hud.js';

const DEG = Math.PI / 180;
const $ = (id) => document.getElementById(id);

// ---------- 設定（その端末に保存） ----------
const SETTINGS_KEY = 'gunSurvive.settings.v1';
const settings = { quality: 'high', fps: 'on', sens: '1', assist: 'on', sound: 'on' };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) { /* 保存できない環境 */ }
const params = new URLSearchParams(location.search);
if (params.get('q') === 'low' || params.get('q') === 'high') settings.quality = params.get('q');
if (params.get('fps') === '0') settings.fps = 'off';
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* 無視 */ } }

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
const player = new Player(world);
const fx = new FX(scene, world);
const sfx = new Sfx();
const enemies = new Enemies(scene, world, fx, sfx);
const weapon = new Weapon(camera, MACHINE_GUN);
const hud = new Hud();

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
let state = 'title'; // title | play | pause | settings | result
let settingsFrom = 'title';
let playTime = 0, kills = 0, shots = 0, hits = 0;
let clearT = 0; // ぜんぶ倒してからの時間

function newGame() {
  player.reset();
  weapon.reset();
  enemies.reset();
  fx.clear();
  playTime = 0; kills = 0; shots = 0; hits = 0; clearT = 0;
  hud.clearVignette();
  weapon.shotCount = 0;
  hud.setEnemies(enemies.alive);
}

function showSheet(id) {
  for (const s of ['title', 'pause', 'settings', 'result']) $(s).hidden = s !== id;
  menu.focusFirst(id ? $(id) : null);
}

function startPlay() {
  sfx.unlock();
  state = 'play';
  showSheet(null);
  $('hud').hidden = false;
  input.requestLock();
}
function pauseGame() {
  if (state !== 'play') return;
  state = 'pause';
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
  state = 'title';
  $('hud').hidden = true;
  showSheet('title');
  input.exitLock();
  newGame();
}
function endGame(win) {
  state = 'result';
  hud.clearVignette();
  input.exitLock();
  $('resultTitle').textContent = win ? 'ぜんぶ たおした！' : 'やられた…';
  const acc = shots ? Math.round((hits / shots) * 100) : 0;
  $('resultText').textContent = `たおした数 ${kills} ／ じかん ${playTime.toFixed(1)} 秒 ／ めいちゅう ${acc}%`;
  showSheet('result');
  if (win) sfx.clear();
}

enemies.onKill = (e) => {
  kills++;
  hud.setEnemies(enemies.alive);
  hud.toastMsg(e.kind === 'drone' ? 'ドローン げきは！' : '的 げきは！', 0.9);
  input.rumble(0.6, 0.8, 140);
};
enemies.onPlayerHit = (n) => {
  if (state !== 'play') return;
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
$('resumeBtn').addEventListener('click', resume);
$('restartBtn').addEventListener('click', () => { newGame(); startPlay(); });
$('toTitleBtn').addEventListener('click', toTitle);
$('againBtn').addEventListener('click', () => { newGame(); startPlay(); });
$('resultTitleBtn').addEventListener('click', toTitle);
$('settingsBack').addEventListener('click', closeSettings);
$('menuBtn').addEventListener('click', () => { if (state === 'play') pauseGame(); });
document.querySelectorAll('[data-open="settings"]').forEach((b) => b.addEventListener('click', () => openSettings(state)));
document.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => {
  settings[b.dataset.set] = b.dataset.val;
  saveSettings();
  if (b.dataset.set === 'quality') applyQuality();
  if (b.dataset.set === 'fps') $('fps').hidden = settings.fps !== 'on';
  if (b.dataset.set === 'sound') sfx.setEnabled(settings.sound === 'on');
  refreshSettingButtons();
  sfx.ui();
}));
function refreshSettingButtons() {
  document.querySelectorAll('[data-set]').forEach((b) => b.classList.toggle('on', settings[b.dataset.set] === b.dataset.val));
}
// どこかをさわったら音を使えるように（iPad）
for (const ev of ['pointerdown', 'touchstart', 'keydown']) addEventListener(ev, () => sfx.unlock(), { passive: true });
// PC：マウスのロックが外れたら一時停止
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && input.lastDevice === 'mouse') pauseGame(); });
// 遊んでいる最中に画面をクリックしたらロックしなおす
canvas.addEventListener('click', () => { if (state === 'play' && !input.locked) input.requestLock(); });
input.onPadChange = (pad) => {
  const el = $('padStatus');
  if (pad) { el.textContent = `コントローラ：つながった（${pad.id.slice(0, 40)}）`; el.className = 'pad on'; }
  else { el.textContent = 'コントローラ：まだ見つかっていません（ボタンを どれか おしてね）'; el.className = 'pad off'; }
};

// ---------- ねらいの手助け（コントローラのときだけ） ----------
const aim = { snapT: 0, snapTarget: null, prevAds: false, onTarget: false };
const _cp = new THREE.Vector3(), _cf = new THREE.Vector3(), _to = new THREE.Vector3();
// 照準のまわりで一番ねらいやすい敵をさがす
function findAimTarget(maxDeg) {
  camera.getWorldPosition(_cp);
  _cf.set(-Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), -Math.cos(player.yaw) * Math.cos(player.pitch));
  let best = null, bestScore = Infinity;
  for (const e of enemies.list) {
    if (!e.alive) continue;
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
function wrapAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

function updateLook(dt, inp) {
  const sens = parseFloat(settings.sens) || 1;
  const ads = weapon.adsT;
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

  // マウス
  const mk = 0.0022 * sens * (1 - ads * 0.45);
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
  input.poll();
  weapon.root.visible = state === 'play' || state === 'pause' || state === 'settings' && settingsFrom === 'pause';
  if (state === 'play') {
    const inp = input.read();
    if (inp.menu) { pauseGame(); input.endFrame(); return; }
    if (inp.fpsToggle) { settings.fps = settings.fps === 'on' ? 'off' : 'on'; $('fps').hidden = settings.fps !== 'on'; saveSettings(); }
    playTime += dt;
    player.lookDelta.set(0, 0);
    updateLook(dt, inp);
    player.update(dt, inp, { ads: inp.ads && !player.sprinting });
    for (const ev of player.events) {
      if (ev === 'step') sfx.step(player.sprinting);
      if (ev === 'jump') sfx.jump();
      if (ev === 'land') { sfx.land(); input.rumble(0.3, 0.1, 80); }
    }
    player.applyCamera(camera);
    camera.updateMatrixWorld(true);
    const before = weapon.shotCount;
    weapon.update(dt, {
      inp, player, world, enemies, fx, sfx,
      onHit: (e, killed) => { hits++; hud.hitMarker(killed); },
      rumble: (a, b, ms) => input.rumble(a, b, ms),
    });
    shots += weapon.shotCount - before;
    enemies.update(dt, player);
    sfx.setHum(enemies.nearestDroneDist(player.eyePos), enemies.alive);
    // 視野（覗き込みで せまく）
    const fov = baseFov * (1 + (MACHINE_GUN.adsFov - 1) * weapon.adsT) * (1 + weapon.sprintT * 0.06);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    hud.update(dt, { player, weapon, camera, onTarget: aim.onTarget, ads: weapon.adsT });
    // さいごの1体のあと 0.9 秒で結果へ（一時停止しても、つづければ進む）
    if (state === 'play' && enemies.alive === 0) { clearT += dt; if (clearT >= 0.9) endGame(true); }
  } else {
    menu.update(dt);
    sfx.setHum(99, 0);
    // タイトルでは島をゆっくり見回す
    if (state === 'title') {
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

function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.05, Math.max(0, raw));
  const t0 = performance.now();
  renderer.info.reset();
  update(dt);
  if (usePost && composer) composer.render(dt); else renderer.render(scene, camera);
  // fps の表示
  perf.frames++; perf.acc += raw; perf.msAcc += performance.now() - t0; perf.worst = Math.max(perf.worst, raw);
  if (perf.acc >= 0.5) {
    perf.fps = perf.frames / perf.acc; perf.ms = perf.msAcc / perf.frames;
    if (settings.fps === 'on') {
      const info = renderer.info.render;
      $('fps').textContent = `${perf.fps.toFixed(0)} fps  (最悪 ${(perf.worst * 1000).toFixed(0)}ms)\nCPU ${perf.ms.toFixed(1)}ms  描画 ${info.calls}回\n画質 ${settings.quality === 'high' ? '高' : '低'}  ${renderer.getPixelRatio().toFixed(2)}x`;
    }
    perf.frames = 0; perf.acc = 0; perf.msAcc = 0; perf.worst = 0;
  }
}

// ---------- 起動 ----------
$('fps').hidden = settings.fps !== 'on';
sfx.setEnabled(settings.sound === 'on');
refreshSettingButtons();
applyQuality();
newGame();
showSheet('title');
window.__gsBoot = true;
requestAnimationFrame((t) => { last = t; frame(t); });

// 確かめ用（Playwright などから見る）
window.__gs = {
  get state() { return state; }, player, weapon, enemies, world, fx, input, camera, renderer, settings, perf,
  startPlay, newGame, applyQuality, pauseGame, resume, aim, findAimTarget,
  // 決まった刻みでゲームを進める（描画なし）。テスト用
  simulate(dt, n = 1) { for (let i = 0; i < n; i++) update(dt); },
};
