import * as THREE from '../lib/three.module.js';
import { buildTrack, wrapPi } from './track.js';
import { COURSES, mirror } from './courses.js';
import { P, chargeLevel, DT } from './physics.js';
import { Race, assist } from './race.js';
import { LEVELS } from './ai.js';
import { buildWorld } from './world.js';
import { RACERS, makeKartMesh, makeCockpit } from './karts.js';
import { toon, Builder, G } from './toon.js';
import { Particles, speedLines } from './effects.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { ITEMS, RULE } from './items.js';
import { ItemFx } from './itemfx.js';
import { POINTS, standings } from './points.js';
import { ICONS } from './icons.js';
import { Tilt, FULL } from './tilt.js';
import { AUTO, adjust, gaveUp } from './auto.js';

const $ = id => document.getElementById(id), KEY = 'fuwadori-gp-v1';
const fail = m => { $('err').hidden = false; $('err').textContent = 'うまく うごきませんでした。ページを ひらきなおしてね。（' + m + '）'; };
let alive = false; // 動き出したあとの、遊びに関わらない失敗では知らせを出さない
addEventListener('error', e => alive ? console.warn(e.message) : fail(e.message)); addEventListener('unhandledrejection', e => alive ? console.warn(e.reason) : fail(e.reason?.message || e.reason));

// ---- 設定と記録（この端末の中だけに保存） ----
const save = { racer: 0, level: 'auto', count: 8, assist: false, course: 'sky-harbor', mirror: false, items: true, preset: 'standard', quality: 'auto', fx: true, view: 'back', tilt: false, gain: 'normal', flip: false, sound: true, music: true, best: {}, cup: {}, auto: {}, lap: 0, seen: false, time: 'auto', gim: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
if (!LEVELS[save.level] || !save.autoIntro) save.level = 'auto'; save.autoIntro = true; if (!save.auto || typeof save.auto !== 'object') save.auto = {}; /* 「おまかせ」ができたとき、1回だけそちらに切り替える */ if (!RACERS[save.racer]) save.racer = 0; if (![4, 8].includes(save.count)) save.count = 8; if (!save.cup || typeof save.cup !== 'object') save.cup = {}; if (save.course !== 'gp' && !COURSES.some(c => c.id === save.course)) save.course = 'sky-harbor'; if (typeof save.items !== 'boolean') save.items = true; if (!['standard', 'chaos', 'technique'].includes(save.preset)) save.preset = 'standard'; if (!['auto', 'day', 'dusk', 'night'].includes(save.time)) save.time = 'auto'; if (typeof save.gim !== 'boolean') save.gim = true; if (save.view !== 'eye') save.view = 'back'; save.tilt = save.tilt === true; save.flip = save.flip === true; if (!FULL[save.gain]) save.gain = 'normal'; if (!save.best || typeof save.best !== 'object') save.best = {}; if (!(save.lap > 0)) save.lap = 0;
const fmt = t => t ? `${Math.floor(t / 60)}:${(Math.floor(t % 60 * 10) / 10).toFixed(1).padStart(4, '0')}` : '—';

// ---- 画質 ----
const Q = {
  high: { name: 'きれい', px: 2, shadow: 2048, kOut: true, sOut: true, parts: 900 },
  balanced: { name: 'ふつう', px: 1.5, shadow: 1024, kOut: true, sOut: false, parts: 500 },
  lite: { name: 'かるい', px: 1, shadow: 0, kOut: false, sOut: false, parts: 180 },
};
let autoQ = 'balanced', q = null, dirty = true; if (save.quality !== 'auto' && !Q[save.quality]) save.quality = 'auto';
const cv = $('gl'), R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
R.shadowMap.type = THREE.PCFShadowMap;
let T = null, W = null, scene = null; const cam = new THREE.PerspectiveCamera(62, 1, .3, 1400);
// 走る人・火花・アイテムは、コースを替えても使い回す
const actors = new THREE.Group(), parts = new Particles(900); actors.add(parts.mesh); const fx = new ItemFx(actors), meshOf = k => meshes[racerOf(k)];
const meshes = RACERS.map(r => { const m = makeKartMesh(r); actors.add(m); return m; });
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 4, 32, 32, 31); d.addColorStop(0, 'rgba(25,30,80,.6)'); d.addColorStop(1, 'rgba(25,30,80,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const blobs = meshes.map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 5.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); actors.add(m); return m; });
function loadCourse() {
  const base = gp ? COURSES[gp.results.length] : COURSES.find(c => c.id === save.course) || COURSES[0], def = (gp ? gp.o : save).mirror ? mirror(base) : base; const o = gp ? gp.o : save, wk = `${def.id}-${o.time}-${o.gim}`; if (W?.key === wk) return; const old = W;
  T = buildTrack(def); W = buildWorld(T, o); W.key = wk; scene = W.scene; scene.add(actors); old?.dispose(); drawMapBg(); if (q) applyQuality();
}
function applyQuality() {
  const key = save.quality === 'auto' ? autoQ : save.quality; q = Q[key]; q.key = key;
  R.shadowMap.enabled = W.sun.castShadow = !!q.shadow; if (q.shadow && W.sun.shadow.mapSize.x !== q.shadow) { W.sun.shadow.mapSize.set(q.shadow, q.shadow); W.sun.shadow.map?.dispose(); W.sun.shadow.map = null; }
  meshes.forEach(m => m.userData.out.visible = q.kOut); W.staticOutline.visible = q.sOut; parts.cap = q.parts; size();
  $('qnow').textContent = save.quality === 'auto' ? `いまは「${q.name}」` : '';
}
let wasWide = innerWidth > innerHeight;
function size() { const wide = innerWidth > innerHeight; if (wasWide && !wide && input.tilt?.live && state === 'race') { pause(true); $('pNote').hidden = false; } if (wide) $('pNote').hidden = true; wasWide = wide; const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, q.px)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); parts.mat.uniforms.h.value = h * R.getPixelRatio() * .8; $('lines').width = w >> 1; $('lines').height = h >> 1; dirty = true; }
addEventListener('resize', size);

// ---- 状態 ----
const input = new Input($('stick'), $('knob'), $('charge'), $('zone'), $('item')), snd = new Sound(), tilt = new Tilt(); snd.on = save.sound; snd.bgm = save.music !== false;
if (window.self !== window.top) document.documentElement.classList.add('framed');
let state = 'title', race = null, acc = 0, last = 0, clock = 0, camDir = 0, camY = 0, fov = 62, shake = 0, endT = 0, hintT = 0, popT = 0, cntShown = 9, fps = 60, slow = 0, lineAmt = 0, demo = 0, resumeT = 0, tips = {}, rec = {}, wake = null, eyeOn = false, eyeP = 0, cock = null, gp = null, pod = null; // gp＝グランプリの途中経過、pod＝表彰台
const colorsLv = ['#dfe8f2', '#3fc4ff', '#ff9a2e', '#b56bff'];
const setState = s => { state = document.body.dataset.state = s; };
const racerOf = k => (save.racer + k.id) % RACERS.length;
const pop = t => { $('pop').textContent = t; $('pop').classList.remove('show'); void $('pop').offsetWidth; $('pop').classList.add('show'); popT = 1.3; };
const hint = (t, d = 3, kind = '') => { tips.kind = kind; $('hint').textContent = t; $('hint').classList.add('show'); hintT = d; };
const big = (t, c = '#fff') => { const b = $('big'); b.textContent = t; b.style.color = c; b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); };
const flash = a => { if (save.fx) $('flash').animate([{ opacity: a }, { opacity: 0 }], 260); };

function burst(k, n, col, sp, size, life, up = 3) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (.5 + Math.random() * .6); parts.add(k.x, k.y + .5, k.z, Math.cos(a) * s + Math.sin(k.dir) * k.v * .5, Math.random() * up, Math.sin(a) * s + Math.cos(k.dir) * k.v * .5, col, size, life, 5); } }
// アイテムの出来事。自分に関わるものだけ大きく知らせる
const HITN = { bomb: 'ボム', rocket: 'ロケット', wave: 'ウェーブ', slime: 'スライム', star: 'スター' };
function onItem(type, k, a, by) {
  const p = race.player, me = k === p && !k.finish, near = Math.hypot(k.x - p.x, k.z - p.z) < 70;
  if (type === 'box' && near) { burst(k, 12, '#ff6b9a', 6, .55, .4); if (me) snd.tone(880, 0, .08, 'triangle', .2); }
  if (type === 'item' && me) { snd.tone(660, .06, .08, 'triangle', .2); snd.tone(990, .14, .16, 'triangle', .22); $('item').classList.remove('got'); void $('item').offsetWidth; $('item').classList.add('got'); if (!save.itemSeen && !tips.item && !(tips.kind === 'jump' && hintT > 0)) { tips.item = 1; $('charge').classList.remove('tip'); $('item').classList.add('tip'); hint(`${ITEMS[a].name}！\n${input.touch ? 'みぎの まるい ボタン' : 'E キー'}で つかおう`, 4.5); } else pop(ITEMS[a].name); }
  if (type === 'use') {
    if (me) { if ($('item').classList.contains('tip')) { $('item').classList.remove('tip'); hintT = Math.min(hintT, .01); } if (!save.itemSeen) { save.itemSeen = true; store(); } }
    if (a === 'wave') { fx.wave(k); if (near) { snd.noise(.5, 180, .6, 900); if (me) shake = .4; } }
    if (a === 'thunder') { flash(.7); snd.noise(.9, 1800, .7, 120); if (!me && !(p.shield > 0) && !(p.star > 0)) pop('サンダー！ ちいさく なっちゃった'); else if (me) pop('サンダー！'); }
    if (me && (a === 'turbo' || a === 'triple')) { snd.noise(.5, 500, .45, 2800); snd.tone(300, 0, .3, 'sawtooth', .08, 900); burst(k, 20, '#ff9a2e', 7, .8, .45); }
    if (me && (a === 'bomb' || a === 'rocket')) snd.tone(a === 'bomb' ? 900 : 300, 0, .3, 'square', .12, a === 'bomb' ? 200 : 1200);
    if (me && a === 'slime') snd.tone(240, 0, .22, 'sine', .3, 90);
    if (me && a === 'shield') { snd.tone(520, 0, .3, 'sine', .25, 1040); pop('まもり ばっちり！'); }
    if (me && a === 'star') { [659, 784, 988, 1318].forEach((f, i) => snd.tone(f, i * .08, .14, 'square', .12)); pop('むてき！'); }
  }
  if (type === 'hit') { if (near) { burst(k, 24, '#ffd23f', 9, .8, .5, 6); burst(k, 10, '#ffffff', 5, 1.1, .4, 3); } if (me) { snd.noise(.35, 260, .8, 90); snd.tone(420, 0, .5, 'square', .14, 90); shake = .7; pop(a === 'slime' ? 'つるん！' : 'やられた！'); } else if (by === p && !p.finish) { snd.tone(784, 0, .09, 'square', .13); snd.tone(1175, .08, .16, 'square', .13); pop(`${RACERS[racerOf(k)].name}に ${HITN[a]} めいちゅう！`); } }
  if (type === 'guard' && near) { burst(k, 14, '#8dffb0', 7, .6, .4); if (me) { snd.tone(1400, 0, .15, 'triangle', .3, 900); pop('ガード！'); } }
  if (type === 'shrunk' && near) burst(k, 14, '#ffe24a', 5, .6, .5, 7);
  if (type === 'clash' && Math.hypot(k.x - p.x, k.z - p.z) < 70) { for (let i = 0; i < 16; i++) parts.add(k.x, k.y, k.z, Math.random() * 14 - 7, Math.random() * 7, Math.random() * 14 - 7, '#ffffff', .8, .35); snd.noise(.2, 900, .4); }
}
// 柵に何度も当たる・1周目でびりのとき、1レースに1回だけ おたすけ を知らせる
function offerHelp() { if (save.assist || tips.help) return; tips.want = 1; if (hintT > 0) return; /* ほかの説明が消えるのを待つ */ tips.help = 1; tips.want = 0; hint('こまったら Ⅱ を おして 「おたすけ」を ありに してね', 5); }
const ITEMEV = new Set(['box', 'item', 'use', 'hit', 'guard', 'shrunk', 'clash']);
function onEvent(type, k, a, by) {
  if (state === 'title' || state === 'result') return; if (ITEMEV.has(type)) return onItem(type, k, a, by); const me = k === race?.player && (!k.finish || type === 'finish');
  if (type === 'go') { tilt.calibrate(); snd.song(T.def.theme); big('GO!', '#ffd23f'); snd.tone(1046, 0, .5, 'square', .16); return; }
  if (type === 'startdash') { pop('スタートダッシュ！'); snd.noise(.6, 500, .5, 2600); shake = .3; return; }
  if (!me) { if (type === 'boost' && Math.hypot(k.x - race.player.x, k.z - race.player.z) < 60) burst(k, 6, colorsLv[a], 4, .5, .35); return; }
  if (type === 'charge') { snd.tone([0, 520, 700, 940][a], 0, .12, 'triangle', .2); burst(k, 8 + a * 4, colorsLv[a], 5, .55, .4); }
  if (type === 'boost') { snd.noise(.3 + a * .16, 420, .3 + a * .1, 2200 + a * 500); snd.tone(260, 0, .25, 'sawtooth', .07, 700); burst(k, 10 + a * 8, colorsLv[a], 7, .8, .45); shake = Math.max(shake, .1 * a); tips.did = 1; if (a === 3) { flash(.35); pop('さいだい ターボ！'); } save.seen = true; }
  if (type === 'pad') { snd.tone(620, 0, .1, 'square', .1); snd.tone(930, .07, .18, 'square', .1); snd.noise(.5, 600, .4, 2600); flash(.18); }
  if (type === 'ring') { snd.tone(988, 0, .1, 'triangle', .25); snd.tone(1318, .08, .22, 'triangle', .25); burst(k, 16, '#ffe24a', 7, .7, .5); pop('かぜの わ！'); }
  if (type === 'landboost') { pop('きれいに ちゃくち！'); snd.noise(.4, 500, .4, 2200); }
  if (type === 'jump') { snd.tone(330, 0, .3, 'triangle', .18, 760); }
  if (type === 'land') { snd.noise(.16, 220, .5); burst(k, 14, '#ffffff', 8, .9, .35, 1); shake = Math.max(shake, Math.min(.45, a * .03)); }
  if (type === 'bump') { tips.bumps = (tips.bumps || []).filter(t => race.t - t < 20); tips.bumps.push(race.t); if (tips.bumps.length >= 3) offerHelp(); snd.noise(.12, 320, .6); snd.tone(140, 0, .12, 'square', .1, 70); shake = Math.max(shake, .25 + a * .4); burst(k, 8, '#ffd23f', 6, .5, .3); }
  if (type === 'touch') { snd.tone(190, 0, .1, 'square', .1, 120); shake = Math.max(shake, .14); }
  if (type === 'fall') { snd.tone(600, 0, .8, 'triangle', .2, 110); $('pop').classList.remove('show'); hint('おちちゃった！ すぐ もどるよ', 1.8); }
  if (type === 'ride' && k === race.player) { snd.noise(.4, 600, .3, 2400); if (!save.rideSeen && hintT <= 0) { save.rideSeen = true; store(); hint('みどりの やじるしに のると はやいよ', 3.5); } else pop('スイスイ！'); }
  if (type === 'turn') { snd.tone(500, 0, .2, 'triangle', .2, 800); if ((tips.w = (tips.w || 0) + 1) === 2) offerHelp(); }
  if (type === 'lap') { const l = k.lap + 1; if (k.lap === 1 && k.rank === race.karts.length) offerHelp(); [659, 784, 988].forEach((f, i) => snd.tone(f, i * .09, .14, 'square', .1)); if (l === race.laps && snd.bgm) snd.mu?.hurry(); pop(l === race.laps ? 'さいごの 1しゅう！' : `${l}しゅうめ`); }
  if (type === 'finish') { snd.song(); big('ゴール！', '#ffd23f'); [523, 659, 784, 1046, 1318].forEach((f, i) => snd.tone(f, i * .12, .3, 'square', .12)); endT = 3; saveBest(k); for (let i = 0; i < 90; i++) parts.add(k.x + Math.random() * 14 - 7, k.y + 3 + Math.random() * 5, k.z + Math.random() * 14 - 7, Math.sin(k.dir) * k.v + Math.random() * 8 - 4, Math.random() * 7, Math.cos(k.dir) * k.v + Math.random() * 8 - 4, ['#ff6b4a', '#ffd23f', '#3fc4ff', '#7fe07a', '#b56bff'][i % 5], .7, 1.8, 6); }
}
const autoKey = () => `${save.racer}${save.assist ? '-help' : ''}`; // 乗り手と おたすけ の有無ごとに、ちょうどよい強さを覚える
// 1レースに1回だけ、結果に合わせて強さを変える。途中で おたすけ を変えたレースでは、強くはしない。上がったら true
function settle() {
  const a = race.auto; if (!a || (state !== 'pause' && state !== 'result')) return false; race.auto = null; const me = race.player, was = a.mul, count = race.karts.length;
  let now = me.finish ? adjust(was, { rank: me.rank, count, lead: race.order[1].finish ? race.order[1].finish - me.finish : 0, behind: me.finish - race.order[0].finish }) : gaveUp(was, { rank: me.rank, count, laps: me.lap }); if (a.assist !== save.assist) now = Math.min(was, now);
  save.auto[a.key] = now; store(); return now > was;
}
function newRace(opt = {}) { const o = gp ? gp.o : save, auto = o.level === 'auto' && !opt.level && !pod ? { key: autoKey(), mul: save.auto[autoKey()] || AUTO.start, assist: save.assist } : null; race = new Race(T, { mul: auto && auto.mul, order: gp ? gp.order : null, count: o.count, level: o.level, seed: (Math.random() * 1e6) | 0, items: o.items ? o.preset : null, gim: o.gim, ev: onEvent, ...opt }); acc = 0; const k = race.player; camDir = k.h; camY = k.y; parts.n = 0; race.auto = auto; }
// 傾き操作は、のりもの目線のときだけ効かせる。センサーは、押した瞬間に動かし始める（iPad の決まり）
const NOTILT = 'かたむきが つかえないよ。パッドで まがってね'; let tiltBad = false;
async function useTilt() {
  tiltBad = false;  tilt.full = FULL[save.gain]; tilt.flip = save.flip; const want = save.tilt && save.view === 'eye'; input.tilt = want ? tilt : null; if (!want) return;
  const r = await tilt.start(); if (r !== 'ok' && input.tilt) { tiltBad = true; if (r !== 'none') input.tilt = null; if (state === 'race') hint(NOTILT, 4); }
}
function setView(v) {
  document.activeElement?.blur(); save.view = v; store(); refresh(); $('view').setAttribute('aria-pressed', v === 'eye'); dirty = true; useTilt(); if (state !== 'race') return;
  pop(v === 'eye' ? 'のりもの めせん' : 'うしろから'); snd.tone(v === 'eye' ? 880 : 660, 0, .08, 'triangle', .18); if (v === 'eye' && input.touch && !save.tilt && !save.tiltSeen) { save.tiltSeen = true; store(); hint('「せってい」で、かたむけて まがる ことも できるよ', 4); }
}
// グランプリは3コースを続けて走る。途中で設定を変えても、始めたときの条件のまま
function startRace() { gp = save.course === 'gp' ? { o: { count: save.count, level: save.level, items: save.items, preset: save.preset, mirror: save.mirror, time: save.time, gim: save.gim }, results: [], order: Math.random() * 1000 | 0, rival: null } : null; runRace(); }
const onward = () => !gp || pod ? startRace() : gp.results.length < COURSES.length ? runRace() : podium();
function runRace() {
  pod = null; podium.g?.removeFromParent();
  useTilt(); snd.start(); snd.song(); loadCourse(); newRace(); setState('race'); for (const s of ['title', 'opt', 'how', 'paused', 'result']) $(s).hidden = true; input.reset(); cntShown = 9; endT = 0; slow = 0; tips = {}; $('rankT').textContent = '/ ' + race.karts.length; $('big').textContent = ''; $('charge').lastElementChild.textContent = 'チャージ'; $('charge').classList.remove('tip'); $('item').hidden = !race.items; $('item').classList.remove('tip', 'got'); shownItem = ''; $('warn').classList.remove('show'); $('pop').classList.remove('show'); document.activeElement?.blur(); document.body.classList.toggle('touch', input.touch);
  keepAwake(true);
}
// 遊んでいる間だけ、画面が消えないようにする
let needWake = false; async function keepAwake(on) { needWake = on; try { if (on && !(wake && !wake.released)) wake = await navigator.wakeLock?.request('screen'); if (!needWake) { await wake?.release(); wake = null; } } catch { } }
// アイテムの あり・なし で記録を分ける
const bestKey = (n = race.karts.length, it = !!race.items, gi = !!race.gim) => `${T.def.id}-${n}${it ? '-item' : ''}${gi ? '-gim' : ''}`;
// 記録はゴールした瞬間に保存する（結果画面の前にやめても残る）
function saveBest(me) { const key = bestKey(), old = save.best[key], bl = Math.min(...me.laps); rec = { old, isB: !old || me.finish < old, bl }; if (rec.isB) save.best[key] = me.finish; if (!save.lap || bl < save.lap) save.lap = bl; store(); }
function title(stay) { gp = pod = null; podium.g?.removeFromParent(); loadCourse(); if (!stay) snd.hush(); snd.song(T.def.theme, true); keepAwake(false); newRace({ count: 5, level: 'easy', playerSlot: 0, items: null }); race.t = 0; setState('title'); if (!stay) { for (const s of ['opt', 'how', 'paused', 'result']) $(s).hidden = true; $('title').hidden = false; } refresh(); }
function pause(on) { if (on && state === 'race') { setState('pause'); dirty = true; snd.hush(); snd.mu?.hold(true); keepAwake(false); input.reset(); document.activeElement?.blur(); $('pNote').hidden = true; unsure(); refresh(); $('paused').hidden = false; } else if (!on && state === 'pause') { $('paused').hidden = true; setState('race'); input.reset(); snd.start(); snd.mu?.hold(false); keepAwake(true); last = performance.now(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

function result() {
  // まだ走っている CPU は、同じ計算を最後まで進めてタイムを出す
  setState('result'); snd.hush(); snd.song(T.def.theme, true); let n = 0; while (!race.over && n++ < 60 * 150) race.step(null);
  const me = race.player, { old, isB, bl } = rec, up = settle();
  if (gp) gp.results.push(race.order.map(k => k.id)); const sum = gp && standings(gp.results, race.karts.length), tb = POINTS[race.karts.length], leg = gp?.results.length; if (gp && gp.rival === null) gp.rival = sum[Math.max(1, sum.findIndex(x => x.id === 0)) - (sum[0].id === 0 ? 0 : 1)].id; /* 1レースめのあと、すぐ上の相手（自分が1位なら2位）をライバルにする */ const pts = id => sum.find(x => x.id === id).points, gap = gp && pts(gp.rival) - pts(0), rn = gp && RACERS[racerOf({ id: gp.rival })].name;
  $('resT').textContent = (gp ? `${leg}レースめ ` : '') + (me.rank === 1 ? gp ? '1位！' : 'ゆうしょう！' : `${me.rank}位！`);
  const aw = [], S = me.final; if (up) aw.push('あいてが ちょっと つよくなった！'); if (isB && old) aw.push('じこベスト こうしん'); if (me.kos >= 3) aw.push('アイテム めいじん'); if (S.drift > 18) aw.push('ドリフト めいじん'); if (S.boosts >= 20) aw.push('ターボ めいじん'); if (S.rings >= 6) aw.push('そらの たつじん'); if (!S.bumps && !S.falls) aw.push('ノーミス'); if (!aw.length) aw.push('かんそう おめでとう');
  $('award').replaceChildren(...aw.slice(0, gp ? 2 : 3).map(t => Object.assign(document.createElement('span'), { textContent: t })));
  $('resL').replaceChildren(...race.order.map((k, i) => { const r = RACERS[racerOf(k)], tr = document.createElement('tr'); if (k === me) tr.className = 'me'; const a = document.createElement('td'), b = document.createElement('td'), c = document.createElement('td'), d = document.createElement('i'); a.textContent = `${i + 1}位`; d.style.background = r.body; b.append(d, r.name + (k === me ? '（きみ）' : '')); c.textContent = fmt(k.finish); tr.append(a, b, c); if (gp) { const p = document.createElement('td'), s = document.createElement('td'); p.textContent = `+${tb[i]}`; s.textContent = `${sum.find(x => x.id === k.id).points}てん`; tr.append(p, s); } return tr; }));
  $('again').textContent = !gp ? 'もういちど' : leg < COURSES.length ? `つぎは ${COURSES[leg].name}` : 'ひょうしょうしきへ';
  $('resB').textContent = gp ? `いま ${sum.findIndex(x => x.id === 0) + 1}位！ ライバル ${rn}${gap > 0 ? `まで あと ${gap}てん` : gap < 0 ? `に ${-gap}てん リード` : `と おなじ てん`}` : `いちばん はやい 1しゅう ${fmt(bl)}　じこベスト ${fmt(save.best[bestKey()])}`; showResult(); // ボタンを選んでおかない（スペースの連打で進まないように）
}
function showResult() {
  unsure();  $('result').hidden = false; $('result').firstElementChild.scrollTop = 0; resumeT = performance.now(); for (const n of ['again', 'toTitle']) { $(n).disabled = true; setTimeout(() => { $(n).disabled = false; }, 1000); } document.activeElement?.blur();
}
// 表彰式：上位3人を台に乗せ、4位以下なら自分は手前に並ぶ
const cupKey = o => `${o.level}-${o.count}${o.items ? '-item' : ''}${o.mirror ? '-mirror' : ''}${o.gim ? '-gim' : ''}`;
function podium() {
  const n = race.karts.length, sum = standings(gp.results, n), me = sum.findIndex(x => x.id === 0) + 1, key = cupKey(gp.o), old = save.cup[key]; if (!(old <= me)) save.cup[key] = me; store(); newRace({ count: n, items: null }); pod = sum.map(x => x.id);
  if (!podium.g) { const g = podium.g = new THREE.Group(), b = new Builder(); [[0, 1.7, '#ffd23f'], [1, 1.1, '#dfe8f2'], [2, .6, '#f0a060']].forEach(([i, h, c]) => { const x = [0, 4.1, -4.1][i]; b.add(G.cyl, c, x, h / 2, 0, { s: [1.95, h, 1.95] }).add(G.cyl, '#ffffff', x, h - .06, 0, { s: [2.02, .14, 2.02] }); for (let q = 0; q < 3 - i; q++) b.add(G.star, '#ff6b4a', x + (q - (2 - i) / 2) * .7, h * .5, 1.95, { s: .26 }); }); g.add(new THREE.Mesh(b.build(), toon())); }
  const p = T.at(T.startS + 14); podium.g.position.set(p.x, T.y[T.I(Math.round((T.startS + 14) / T.step))], p.z); podium.g.rotation.y = T.ang[T.I(Math.round((T.startS + 14) / T.step))]; scene.add(podium.g);
  $('resT').textContent = me === 1 ? 'グランプリ ゆうしょう！' : `グランプリ ${me}位！`; const aw = [me === 1 ? 'チャンピオン' : me <= 3 ? 'ひょうしょうだい' : 'かんそう おめでとう']; if (old && me < old) aw.push('さいこう じゅんい こうしん'); if (gp.results.every(r => r[0] === 0)) aw.push('3れんしょう');
  $('award').replaceChildren(...aw.map(t => Object.assign(document.createElement('span'), { textContent: t })));
  $('resL').replaceChildren(...sum.map((x, i) => { const r = RACERS[racerOf(x)], tr = document.createElement('tr'); if (x.id === 0) tr.className = 'me'; const td = [`${i + 1}位`, '', x.places.join('・') + '位', `${x.points}てん`].map(t => Object.assign(document.createElement('td'), { textContent: t })), d = document.createElement('i'); d.style.background = r.body; td[1].append(d, r.name + (x.id === 0 ? '（きみ）' : '')); tr.append(...td); return tr; }));
  const mine = sum[me - 1], tie = sum.filter(x => x.id && x.points === mine.points), byW = tie.some(x => x.wins !== mine.wins), byL = tie.some(x => x.wins === mine.wins); $('resB').textContent = (tie.length ? `おなじ てんは ${[byW && '1位の かず', byL && 'さいごの レースの じゅんい'].filter(Boolean).join('と ')}で きめたよ。` : 'たくさん あそんだね。') + 'ひとやすみ しよう！'; $('again').textContent = 'もういちど グランプリ'; showResult();
  [523, 523, 523, 698, 880, 784, 698, 880, 1046].forEach((f, i) => snd.tone(f, i * .14, i === 8 ? .6 : .16, 'square', .1)); flash(.4);
}
function drawPod(dt) {
  const g = podium.g, a = g.rotation.y, s = Math.sin(a), c = Math.cos(a), at = (x, z) => [g.position.x + c * x + s * z, g.position.z - s * x + c * z]; meshes.forEach((m, i) => { m.visible = blobs[i].visible = false; });
  pod.forEach((id, i) => { if (i > 2 && id) return; const m = meshes[racerOf({ id })], u = m.userData, [x, h] = i < 3 ? [[0, 4.1, -4.1][i], [1.7, 1.1, .6][i]] : [0, 0], z = i < 3 ? 0 : 5.5, [X, Z] = at(x, z), hop = Math.abs(Math.sin(clock * (4.4 - i * .3) + i)) * (i === 0 ? .7 : i < 3 ? .3 : .15); m.visible = u.body.visible = true; m.scale.setScalar(i < 3 ? 1 : .8); m.position.set(X, g.position.y + h + hop, Z); m.rotation.set(0, a + Math.sin(clock * 1.3 + i) * .35, 0); u.body.rotation.set(0, 0, 0); u.body.scale.set(1, 1, 1); u.out.visible = q.kOut; for (const w of u.wings) w.scale.setScalar(.001); });
  if (Math.random() < dt * 34) { const [X, Z] = at(Math.random() * 18 - 9, Math.random() * 6 - 2); parts.add(X, g.position.y + 9, Z, Math.random() * 2 - 1, -1, Math.random() * 2 - 1, ['#ff6b4a', '#ffd23f', '#3fc4ff', '#7fe07a', '#b56bff'][clock * 9 % 5 | 0], .5, 2.4, 2); }
  const wide = cam.aspect > 1, fr = Math.max(.3, $('result').firstElementChild.getBoundingClientRect().left / innerWidth), pw = 13.5 / fr, d = wide ? pw / (.932 * cam.aspect) : 26, w = Math.sin(clock * .22) * .25, [X, Z] = at(Math.sin(w) * d, Math.cos(w) * d), sx = wide ? pw * (.5 - fr / 2) : 0, [lx, lz] = at(sx, 0); cam.position.set(X, g.position.y + 4.2, Z); look.set(lx, g.position.y + (wide ? 1.6 : -6), lz); cam.up.set(0, 1, 0); cam.lookAt(look); if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
}

// ---- メニュー ----
const OPT = { course: [...COURSES.map(c => [c.id, c.short]), ['gp', '3レース']], mirror: [[false, 'ふつう'], [true, 'さかさま']], time: [['auto', 'おまかせ'], ['day', 'ひる'], ['dusk', 'ゆうがた'], ['night', 'よる']], gim: [[false, 'なし'], [true, 'あり']], level: Object.entries(LEVELS).map(([k, v]) => [k, v.name]), count: [[4, '4人'], [8, '8人']], assist: [[false, 'なし'], [true, 'あり']], items: [[false, 'なし'], [true, 'あり']], view: [['back', 'うしろ'], ['eye', 'のりもの']], tilt: [[false, 'なし'], [true, 'あり']], gain: [['weak', 'よわい'], ['normal', 'ふつう'], ['strong', 'つよい']], flip: [[false, 'ふつう'], [true, 'はんたい']], preset: [['standard', 'ふつう'], ['chaos', 'はちゃめちゃ'], ['technique', 'スピード']], quality: [['auto', 'おまかせ'], ...Object.entries(Q).map(([k, v]) => [k, v.name])], fx: [[true, 'ふつう'], [false, 'ひかえめ']], sound: [[true, 'あり'], [false, 'なし']], music: [[true, 'あり'], [false, 'なし']] };
OPT.assist2 = OPT.assist; // とめる画面にも同じ切り替えを置く
for (const [k0, list] of Object.entries(OPT)) for (const [v, n] of list) { const k = k0 === 'assist2' ? 'assist' : k0, b = document.createElement('button'); b.textContent = n; b.onclick = () => { if (k === 'tilt' && v) { openTilt(); return; } save[k] = v; store(); refresh(); snd.start(); if (k === 'sound') snd.set(v); if (k === 'music') { snd.setBgm(v); if (state === 'pause') snd.mu?.hold(true); } snd.tone(700, 0, .06, 'triangle', .15); if (k === 'quality') applyQuality(); if (k === 'view') setView(v); if (k === 'tilt' || k === 'gain' || k === 'flip') { const z = k === 'flip'; if (z) tilt.zero = 0; useTilt(); } if (['course', 'mirror', 'time', 'gim'].includes(k)) { if (state === 'title') title(true); } }; b.dataset.v = v; $('o-' + k0).append(b); }
function refresh() { for (const k in OPT) for (const b of $('o-' + k).children) b.setAttribute('aria-pressed', b.dataset.v === String(save[k === 'assist2' ? 'assist' : k])); $('go').textContent = save.course === 'gp' ? 'グランプリ スタート！' : 'スタート！'; $('who').textContent = RACERS[save.racer].name; const cup = save.course === 'gp'; $('courseN').textContent = cup ? 'グランプリ' : T.def.rank; const b = save.best[bestKey(save.count, save.items, save.gim)], w = save.cup[cupKey(save)]; $('best').textContent = cup ? `3レースの ごうけいで しょうぶ！${w ? `　さいこう ${w}位` : ''}` : `${T.name}　${b ? `じこベスト ${fmt(b)}` : 'きろくは まだ ないよ'}`; }
const turn = d => { save.racer = (save.racer + d + RACERS.length) % RACERS.length; store(); refresh(); demo = 1; snd.start(); snd.tone(d > 0 ? 780 : 620, 0, .07, 'triangle', .15); };
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1); $('go').onclick = startRace; let back = null;
const openS = id => { back = state === 'pause' ? 'paused' : 'title'; $(back).hidden = true; $(id).hidden = false; }, closeS = id => { $(id).hidden = true; $(back).hidden = false; };
// 傾き操作の準備。せっていの上に重ねて開く
const TT = { first: 'iPad を ハンドルみたいに もって、みぎ・ひだりに かたむけると まがるよ。がめんが まわらないように、iPad の むきを ロックしてね。', ok: 'うごいたよ！ かたむけて、まるが うごくか みてね。', denied: 'センサーを つかえなかったよ。ページを ひらきなおして、「きょか」を えらんでね。', again: 'もういちど ボタンを おしてね。', none: 'ここでは センサーが つかえないよ。iPad の Safari で ひらいてね（Claude アプリの なかでは つかえません）。' };
let tiltR = 'first'; const tiltUi = r => { tiltR = r; $('tiltT').textContent = TT[r]; $('tiltGo').textContent = r === 'ok' ? 'これで あそぶ' : 'センサーを つかう'; };
function openTilt() { $('opt').hidden = true; $('tiltP').hidden = false; tiltUi(tilt.live ? 'ok' : 'first'); }
function closeTilt(on) { save.tilt = on; if (on) save.view = 'eye'; store(); $('tiltP').hidden = true; $('opt').hidden = false; setView(save.view); }
$('tiltGo').onclick = async () => { if (tilt.live && tiltR === 'ok') return closeTilt(true); $('tiltGo').disabled = true; const r = await tilt.start(true); $('tiltGo').disabled = false; tilt.full = FULL[save.gain]; tilt.flip = save.flip; tilt.zero = 0; tiltUi(r); };
$('tiltNo').onclick = () => closeTilt(false); $('view').onclick = () => setView(save.view === 'eye' ? 'back' : 'eye');
$('toOpt').onclick = $('pOpt').onclick = () => openS('opt'); $('toHow').onclick = () => openS('how'); $('optOk').onclick = () => closeS('opt'); $('howOk').onclick = () => closeS('how');
$('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('restart').onclick = () => { settle(); runRace(); }; // グランプリの途中でやめると得点が消えるので、1回たしかめる
let sureT = 0; function unsure() { for (const n of ['quit', 'toTitle']) { $(n).textContent = 'タイトルへ'; $(n).classList.remove('sure'); } }
$('quit').onclick = $('toTitle').onclick = e => { const b = e.currentTarget; if (b.classList.contains('sure') && performance.now() - sureT < 900) return; /* すばやい2度押しで抜けないように */ if (gp && !pod && !b.classList.contains('sure')) { sureT = performance.now(); b.classList.add('sure'); b.textContent = 'てんすうが きえるよ。やめる？'; return; } unsure(); settle(); title(); }; $('again').onclick = onward;
$('pause').addEventListener('pointerdown', e => { e.preventDefault(); pause(true); });
// ほかの指が画面に触れていてもボタンが効くようにする（そのときブラウザーは click を出さない）
let downB = {}, tapT = -1e4;
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') downB[e.pointerId] = e.target.closest?.('button'); }, true);
addEventListener('pointerup', e => { const b = downB[e.pointerId]; delete downB[e.pointerId]; if (snd.ac && snd.ac.state !== 'running') snd.start(); if (!Object.keys(downB).length) return; if (!b || b.id === 'charge' || b.id === 'item' || b.id === 'pause' || document.elementFromPoint(e.clientX, e.clientY)?.closest('button') !== b) return; b.click(); tapT = performance.now(); }, true);
addEventListener('pointercancel', e => delete downB[e.pointerId], true);
addEventListener('click', e => { if (e.isTrusted && performance.now() - tapT < 450) { e.stopPropagation(); e.preventDefault(); } }, true);
input.onKey = c => {
  const esc = c === 'Escape' || c === 'KeyP' || c === 'PadStart'; const btn = document.activeElement?.tagName === 'BUTTON';
  if (!$('tiltP').hidden) { if (esc) closeTilt(false); return; }
  if (state === 'race' && c === 'KeyV') return setView(save.view === 'eye' ? 'back' : 'eye');
  for (const id of ['opt', 'how']) if (!$(id).hidden) { if (esc || (c === 'Enter' && !btn)) closeS(id); return; }
  if (state === 'race' && esc) pause(true); else if (state === 'pause' && (esc || (c === 'Enter' && !btn))) pause(false);
  else if (state === 'title') { if (c === 'ArrowLeft' && !btn) turn(-1); if (c === 'ArrowRight' && !btn) turn(1); if ((c === 'Enter' && !btn) || c === 'PadStart') startRace(); }
  else if (state === 'result' && (c === 'PadStart' || (c === 'Enter' && !btn)) && performance.now() - resumeT > 1000) onward();
};
addEventListener('pointerdown', e => { const t = e.pointerType === 'touch'; if (t !== input.touch && (t || e.pointerType === 'mouse')) { input.touch = t; document.body.classList.toggle('touch', t); } });
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());

// ---- ミニマップ ----
const map = $('map'), mg = map.getContext('2d'), mbOf = () => { let a = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < T.N; i++) a = [Math.min(a[0], T.x[i]), Math.min(a[1], T.z[i]), Math.max(a[2], T.x[i]), Math.max(a[3], T.z[i])]; return { cx: (a[0] + a[2]) / 2, cz: (a[1] + a[3]) / 2, s: 262 / Math.max(a[2] - a[0], a[3] - a[1]) }; }; let mb = null;
const mx = x => 150 - (x - mb.cx) * mb.s, mz = z => 150 - (z - mb.cz) * mb.s; // スタートの向きが上
const mapBg = document.createElement('canvas'); mapBg.width = mapBg.height = 300; function drawMapBg() { mb = mbOf(); const g = mapBg.getContext('2d'); g.clearRect(0, 0, 300, 300); g.lineJoin = g.lineCap = 'round'; for (const [c, w] of [['#1b2450', 20], ['#ffffff', 12]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); let up = true; for (let i = 0; i <= T.N; i++) { const j = i % T.N; if (T.gap[j]) { up = true; continue; } up ? g.moveTo(mx(T.x[j]), mz(T.z[j])) : g.lineTo(mx(T.x[j]), mz(T.z[j])); up = false; } g.stroke(); } const p = T.at(T.startS); g.fillStyle = '#ff6b4a'; g.fillRect(mx(p.x) - 11, mz(p.z) - 3, 22, 6); }
function drawMap() { mg.clearRect(0, 0, 300, 300); mg.drawImage(mapBg, 0, 0); for (const k of [...race.karts].reverse()) { mg.beginPath(); mg.arc(mx(k.x), mz(k.z), k.id ? 8 : 13, 0, 7); mg.fillStyle = RACERS[racerOf(k)].body; mg.fill(); const rv = gp && k.id && k.id === gp.rival; mg.lineWidth = k.id ? rv ? 6 : 2.5 : 5; mg.strokeStyle = k.id ? rv ? '#ff3d6e' : '#1b2450' : '#ffd23f'; mg.stroke(); } }

// ---- 描画 ----
const lerp = (a, b, f) => a + (b - a) * f, V = new THREE.Vector3(), look = new THREE.Vector3(), tmp = {}; let hudT = 0, shownRank = 0, shownItem = '';
function drawKarts(al, dt) {
  const used = new Set(); meshes.forEach(m => { m.userData.out.visible = q.kOut; m.userData.mesh.castShadow = true; });
  for (const k of race.karts) {
    const id = racerOf(k), m = meshes[id], u = m.userData; used.add(id); const x = lerp(k.px, k.x, al), y = lerp(k.py, k.y, al), z = lerp(k.pz, k.z, al), h = k.ph + wrapPi(k.h - k.ph) * al;
    const gone = k.respawn > 0; m.visible = !gone; blobs[id].visible = !gone; if (gone) continue;
    const hold = k.held && k.grounded, f = 1 - Math.exp(-dt * 9); m.position.set(x, y + .12 + Math.sin(clock * 5 + k.id * 2) * .05 + (hold ? .22 : 0), z);
    u.yaw = lerp(u.yaw, hold ? -k.steer * .42 : -k.steer * .1, f); u.roll = lerp(u.roll, k.steer * (k.glide ? .5 : hold ? .26 : .16), f); u.pitch = lerp(u.pitch, k.grounded ? -Math.atan(T.slope[k.i]) : Math.max(-.4, Math.min(.5, -k.vy * .022)), f);
    m.scale.setScalar(u.sc = lerp(u.sc ?? 1, k.small > 0 ? .55 : 1, f)); m.rotation.set(0, h + (k.spin > 0 ? (k.spin / RULE.spin) ** 1.5 * 12.566 : 0), 0); u.body.rotation.set(u.pitch, u.yaw, u.roll, 'YXZ'); u.open = lerp(u.open, k.glide ? 1 : 0, 1 - Math.exp(-dt * 12)); for (const w of u.wings) w.scale.setScalar(Math.max(.001, u.open)); const sq = k.boost > 0 ? 1.08 : 1; u.body.scale.set(1, 1, lerp(u.body.scale.z, sq, f));
    const g = T.groundY(k.i, k.f), b = blobs[id]; b.visible = g > -500; b.position.set(x, g + .1, z); b.rotation.set(-Math.atan(T.slope[k.i]), h, 0, 'YXZ'); const hh = Math.max(0, y - g); b.scale.setScalar(Math.max(.35, 1 - hh * .06)); b.material.opacity = (q.shadow ? .55 : 1) * Math.max(.25, 1 - hh * .07);
    // 火花と炎
    if (state !== 'pause') { const s = Math.sin(h + u.yaw), c = Math.cos(h + u.yaw), near = k.id === 0 || q.key !== 'lite', lv = chargeLevel(k.charge);
      if (hold && k.charge > .12 && k.v > 8 && near && Math.random() < dt * (k.id ? 25 : 70)) for (const sd of [1, -1]) parts.add(x + c * sd * (eyeOn && !k.id ? 1.7 : 1.15) + s * (eyeOn && !k.id ? 3.4 : -.9), y + .3, z - s * sd * (eyeOn && !k.id ? 1.7 : 1.15) + c * (eyeOn && !k.id ? 3.4 : -.9), c * sd * 3 - s * 4 + Math.random() * 3 - 1.5, 2 + Math.random() * 4, -s * sd * 3 - c * 4 + Math.random() * 3 - 1.5, colorsLv[lv], .26 + lv * .07, .26, 12);
      if (k.boost > 0 && near && Math.random() < dt * (k.id ? 40 : 110)) for (const sd of [.5, -.5]) parts.add(x + c * sd - s * 1.9, y + .7, z - s * sd - c * 1.9, Math.sin(k.dir) * k.v * .55, Math.random(), Math.cos(k.dir) * k.v * .55, colorsLv[k.boostLv] || '#ff9a2e', .62, .16);
      if (k.off && k.grounded && k.v > 12 && near && Math.random() < dt * 40) parts.add(x + Math.random() - .5, y + .2, z + Math.random() - .5, 0, 2, 0, '#d9a770', .8, .4);
      if (k.glide && !k.id && Math.random() < dt * 40) for (const sd of [1, -1]) parts.add(x + c * sd * 3.2, y + .9, z - s * sd * 3.2, 0, 0, 0, '#ffffff', .3, .45); }
  }
  if (state === 'race' && endT <= 0) for (const k of race.karts) if (k.id) { const m = meshes[racerOf(k)]; const fx = Math.sin(camDir), fz = Math.cos(camDir), dx = m.position.x - cam.position.x, dz = m.position.z - cam.position.z, dep = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (dep < (eyeOn ? 1.6 : 6.1) && side < 3.4) m.visible = false; const far = dep > 60; m.userData.out.visible = q.kOut && !far; m.userData.mesh.castShadow = !far; } // カメラの目の前はふさがない
  meshes.forEach((m, i) => { if (!used.has(i)) m.visible = blobs[i].visible = false; });
  const rm = gp && gp.rival !== null && state !== 'title' ? meshes[racerOf({ id: gp.rival })] : null; mark.visible = !!rm?.visible && state === 'race'; if (rm) { const d = cam.position.distanceTo(rm.position), z = Math.max(1, Math.min(7, d * 60 * Math.tan(cam.fov * Math.PI / 360) / innerHeight)); mark.scale.setScalar(z); mark.position.set(rm.position.x, rm.position.y + 2.8 + z * .8 + Math.sin(clock * 4) * .15 * z, rm.position.z); mark.rotation.y = clock * 2; } // 遠くても、画面で同じくらいの大きさに見せる
}
// ライバルの頭の上の矢印
const mark = new THREE.Group(); for (const [c, w, h, side] of [['#ffffff', .72, 1.3, THREE.BackSide], ['#ff3d6e', .5, .9, THREE.FrontSide]]) mark.add(new THREE.Mesh(new THREE.ConeGeometry(w, h, 12).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: c, side, fog: false }))); mark.visible = false; actors.add(mark);
// のりもの目線：頭の位置から見る。酔いにくいよう、画面の傾きと揺れは弱くする
function eyeCam(k, x, y, z, h, dt) {
  const u = meshes[racerOf(k)].userData, sc = u.sc ?? 1, C = cock.userData, b = k.boost > 0 ? 1 : 0, fx1 = save.fx ? 1 : 0, wide = cam.aspect < 1 ? 1.2 : 1;
  camDir += wrapPi(h + wrapPi(k.dir - k.h) * .4 - camDir) * (1 - Math.exp(-dt * 13)); camY += (y - camY) * (1 - Math.exp(-dt * 26));
  const slope = k.grounded ? Math.atan(T.slope[k.i]) : Math.max(-.3, Math.min(.22, k.vy * .014)); eyeP += (slope * .85 - eyeP) * (1 - Math.exp(-dt * 7));
  fov += ((fx1 ? 68 + Math.min(1, k.v / P.max) * 6 + b * 9 : 70) * wide - fov) * (1 - Math.exp(-dt * (b ? 8 : 4)));
  shake = Math.max(0, shake - dt * 1.4); const sh = fx1 * shake * shake * .5, s = Math.sin(camDir), c = Math.cos(camDir), hit = k.spin > 0 ? Math.sin(k.spin * 16) * .1 * fx1 : 0, roll = (input.tilt ? 0 : k.steer * -.03 * fx1) + hit;
  cam.position.set(x - s * .3 + (Math.random() - .5) * sh, camY + .12 + 1.72 * sc + (Math.random() - .5) * sh, z - c * .3); const pt = eyeP - .1; look.set(cam.position.x + s * Math.cos(pt), cam.position.y + Math.sin(pt), cam.position.z + c * Math.cos(pt)); cam.up.set(c * roll, 1, -s * roll); cam.lookAt(look); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
  cock.position.set(x, camY + .12, z); cock.scale.setScalar(sc); cock.rotation.set(-eyeP, camDir + u.yaw * .22, u.roll * .4, 'YXZ'); C.wheel.rotation.z = lerp(C.wheel.rotation.z, k.steer * 1.1, 1 - Math.exp(-dt * 14)); C.out.visible = q.kOut; const lv = chargeLevel(k.charge); C.lamps.forEach((m, i) => m.material.color.set(b ? '#ffd23f' : i < lv ? colorsLv[lv] : '#46507a'));
}
// いま、のりもの目線で描くか。落ちたとき・ゴールのあと・タイトルでは外から見せる
function eyeCheck(al) {
  const k = race.player, y = lerp(k.py, k.y, al), was = eyeOn; eyeOn = save.view === 'eye' && state === 'race' && endT <= 0 && !k.finish && !(k.respawn > 0) && y > T.y[k.i] - 1; const id = racerOf(k), u = meshes[id].userData;
  if (eyeOn && cock?.userData.id !== id) { if (cock) { actors.remove(cock); cock.traverse(o => { if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); }); } cock = makeCockpit(RACERS[id]); cock.userData.id = id; actors.add(cock); }
  $('aura').className = !eyeOn ? '' : k.star > 0 ? 'star' : k.shield > 0 ? 'shield' : '';
  document.body.classList.toggle('eye', eyeOn); if (cock) cock.visible = eyeOn; meshes.forEach((m, i) => { m.userData.body.visible = !(eyeOn && i === id); }); if (eyeOn && !was) { camDir = k.h; camY = y; eyeP = 0; }
}
function camera(al, dt) {
  const k = race.player, x = lerp(k.px, k.x, al), y = lerp(k.py, k.y, al), z = lerp(k.pz, k.z, al), h = k.ph + wrapPi(k.h - k.ph) * al, wide = cam.aspect < 1 ? 1.35 : 1;
  if (state === 'title' || state === 'result' || endT > 0) {
    const a = h + (state === 'title' ? Math.PI * .88 + Math.sin(clock * .25) * .3 : Math.PI * .8 + Math.sin(clock * .3) * .5) , d = 6.4 * wide; V.set(x - Math.sin(a) * -d, y + 2.5, z + Math.cos(a) * -d * -1);
    V.set(x + Math.sin(h + .5 + Math.sin(clock * .25) * .3) * d, y + 2.3, z + Math.cos(h + .5 + Math.sin(clock * .25) * .3) * d); cam.position.copy(V);
    // 右にパネルがあるので、キャラを左に寄せる
    const sx = cam.aspect > 1 ? 2.1 : 0, dx = x - V.x, dz = z - V.z, l = Math.hypot(dx, dz); look.set(x - dz / l * sx, y + (cam.aspect > 1 ? 1.4 : state === 'title' ? .3 : -1.2), z + dx / l * sx); cam.up.set(0, 1, 0); cam.lookAt(look); if (Math.abs(cam.fov - 55) > .01) { cam.fov = 55; cam.updateProjectionMatrix(); } camDir = k.dir; camY = y; return;
  }
  if (eyeOn) { eyeCam(k, x, y, z, h, dt); return; }
  const mix = k.h + wrapPi(k.dir - k.h) * .55; camDir += wrapPi(mix - camDir) * (1 - Math.exp(-dt * 6.5)); const deck = T.y[k.i] - 1, fell = y < deck; camY += (Math.max(y, deck) - camY) * (1 - Math.exp(-dt * (k.grounded ? 14 : 8)));
  const b = k.boost > 0 ? 1 : 0, want = (save.fx ? 60 + Math.min(1, k.v / P.max) * 8 + b * 13 : 66) * (cam.aspect < 1 ? 1.2 : 1); fov += (want - fov) * (1 - Math.exp(-dt * (b ? 9 : 4)));
  const d = (7.4 + (save.fx ? b * .9 : 0)) * wide, up = 3.5 * wide; shake = Math.max(0, shake - dt * 1.4); const sh = save.fx ? shake * shake * 2.2 : 0;
  cam.position.set(x - Math.sin(camDir) * d + (Math.random() - .5) * sh, camY + up + (Math.random() - .5) * sh, z - Math.cos(camDir) * d + (Math.random() - .5) * sh);
  if (fell) look.set(x, Math.max(y, deck - 9), z); else look.set(x + Math.sin(camDir) * 7, camY + 1.5 + Math.max(-2, Math.min(2, T.slope[k.i] * 5)) * (k.grounded ? 1 : 0), z + Math.cos(camDir) * 7); const r = save.fx ? k.steer * -.035 : 0; cam.up.set(Math.cos(camDir) * r, 1, -Math.sin(camDir) * r); cam.lookAt(look); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
}
function hud(dt) {
  const k = race.player; document.body.classList.toggle('tilted', !!input.tilt?.live); if (popT > 0 && (popT -= dt) <= 0) $('pop').classList.remove('show'); if (hintT > 0 && (hintT -= dt) <= 0) { $('hint').classList.remove('show'); $('charge').classList.remove('tip'); }
  if (race.t < 0) { const n = Math.ceil(-race.t); if (n <= 3 && n !== cntShown) { cntShown = n; big(n); snd.tone(523, 0, .2, 'square', .14); } }
  if (k.finish) { $("warn").classList.remove("show"); $("item").hidden = true; return; }
  // その場で教える。やってみたら出さない
  const btn = input.touch ? 'チャージボタン' : 'スペースキー';
  if (gp && race.t > -3.9 && race.t < 0 && !tips.g) { tips.g = 1; pop(`${gp.results.length + 1}レースめ　${T.name}`); popT = 2.4; }
  if (race.t > -3.4 && race.t < 0 && !tips.a) { tips.a = 1; hint(tiltBad ? NOTILT : gp && gp.rival !== null ? `ライバルは ${RACERS[racerOf({ id: gp.rival })].name}！ あたまの やじるしが めじるし` : input.tilt ? 'まっすぐ もって まってね。かたむけると まがるよ' : input.touch ? 'ひだりの パッドで まがる。まえには かってに すすむよ' : '← → で まがる。まえには かってに すすむよ', 4.4); }
  // ドリフトの加速が1回出るまで、曲がり角のたびに（間を空けて4回まで）教える
  if (race.t > (tips.bt || 1) && !tips.did && (tips.b || 0) < 4 && hintT <= 0 && Math.abs(T.curvAhead(k.i, 18, 42)) > .016) { tips.b = (tips.b || 0) + 1; tips.bt = race.t + 11; $('charge').classList.add('tip'); hint(`カーブで ${btn}を おして、はなすと ビュン！`, 4.5); }
  const J = T.jumps[0]; let jd = J.end - k.s; if (jd < 0) jd += T.L; if (jd < 165 && jd > 60 && tips.c !== k.lap && k.lap < 2 && !tips.flew && race.t > 3) { tips.c = k.lap; $('charge').classList.add('tip'); hint(`ジャンプ！ ${btn}を おしっぱなしで とべる`, 4.5, 'jump'); } if (k.glideT > .5) tips.flew = 1; if (tips.kind === 'jump' && hintT > 0) hintT = k.glide ? Math.min(hintT, .01) : jd < 165 ? Math.max(hintT, .4) : hintT; // 遅い子でも、とぶ瞬間まで出しておく
  // ためきったまま押しつづけているとき
  tips.full = k.charge >= P.chargeMax - .02 && k.grounded && jd > 165 ? (tips.full || 0) + dt : 0; const let1 = tips.full > 1; if (let1 !== !!tips.let) { tips.let = let1; $('charge').lastElementChild.textContent = let1 ? 'はなして！' : 'チャージ'; $('charge').classList.toggle('tip', let1); if (let1) { snd.tone(1320, 0, .1, 'triangle', .2); if (!input.touch) hint('スペースキーを はなして！', 1.6); } }
  if (tips.want && hintT <= 0) offerHelp();
  if (k.wrong > .8) hint('ぎゃくむき！ すぐ もどるよ', .7);
  if (race.items) {
    const key = k.item ? k.item + k.stock : '-'; if (key !== shownItem) { shownItem = key; $('item').classList.toggle('empty', !k.item); $('itemI').innerHTML = k.item ? ICONS[k.item] : ''; $('itemN').textContent = k.stock > 1 ? '×' + k.stock : ''; if (!k.item) $('item').classList.remove('tip'); }
    // 自分をねらう弾が近い
    const w = race.items.shots.some(s => s.by !== k && (s.to === k || (s.type === 'bomb' && Math.abs(wrapPi(Math.atan2(k.x - s.x, k.z - s.z) - s.dir)) < .2)) && Math.hypot(s.x - k.x, s.z - k.z) < 45 && (s.x - k.x) * Math.sin(k.h) + (s.z - k.z) * Math.cos(k.h) < 0); if (w !== !!tips.warn) { tips.warn = w; $('warn').classList.toggle('show', w); if (w) { snd.tone(1200, 0, .08, 'square', .1); snd.tone(1200, .14, .08, 'square', .1); } }
  }
  $('spdN').textContent = Math.round(Math.abs(k.v) * 3); const lv = chargeLevel(k.charge), c = k.charge / P.chargeMax; const gi = $('gauge').firstElementChild; gi.style.transform = `scaleX(${c})`; gi.style.background = colorsLv[lv]; $('ring').style.strokeDasharray = `${c * 100} 100`; $('ring').style.cssText += `stroke:${colorsLv[lv]}!important`;
  if (k.rank !== shownRank) { const up = k.rank < shownRank; shownRank = k.rank; $('rankN').textContent = k.rank; if (up && race.t > 2) { $('rankN').classList.remove('up'); void $('rankN').offsetWidth; $('rankN').classList.add('up'); } }
  $('lapN').textContent = Math.min(race.laps, Math.max(0, k.lap) + 1); $('time').textContent = fmt(Math.max(0, race.t)) === '—' ? '0:00.0' : fmt(Math.max(0, race.t)); if ((hudT += dt) > .05) { hudT = 0; drawMap(); }
}
setInterval(() => { if ($('tiltP').hidden) return; $('tiltM').classList.toggle('live', tilt.live); $('tiltM').lastElementChild.style.left = 50 + tilt.steer * 44 + '%'; }, 33);
const stats = window.__stats = { frames: 0, t: 0 };
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(.1, Math.max(0, raw)); if (raw <= 0) return; stats.frames++; stats.t += raw; const inp = input.read();
  if (state !== 'pause') {
    clock += dt; acc = Math.min(acc + dt, .1);
    while (acc >= DT) { acc -= DT; if (!pod && !tilt.asking) race.step(state === 'race' ? (save.assist ? assist(inp, race.player, T) : inp) : null); if (inp.use) inp.use = input.useQ = false; }
    parts.update(dt); for (const f of W.anim) f(clock); W.gim?.(race.t);
    if (state === 'race') { hud(dt); snd.drive(race.player, race.t > -3 && !race.player.finish); if (endT > 0 && (endT -= dt) <= 0) result(); }
    // 重いときは自動で画質を下げる（3秒続けて 40fps を切ったら）
    if (state === 'race' && save.quality === 'auto' && raw < .5) { fps += (1 / raw - fps) * .03; slow = fps < 40 ? slow + raw : 0; if (slow > 3) { slow = 0; fps = 60; const lower = { high: 'balanced', balanced: 'lite' }[autoQ]; if (lower) { autoQ = lower; applyQuality(); } } }
    const al = acc / DT; eyeCheck(al); if (!pod) drawKarts(al, dt); fx.update(race, al, dt, clock, parts, meshOf, save.fx); pod ? drawPod(dt) : camera(al, dt); const p = race.player; W.sun.position.set(p.x - 45, p.y + 62, p.z + 32); W.sun.target.position.set(p.x + Math.sin(camDir) * 16, p.y, p.z + Math.cos(camDir) * 16); W.sky.position.copy(cam.position);
    if (W.rings) W.rings.forEach((m, i) => m.material.opacity = race.player.ringDone[i] === race.player.lap ? .25 : .95);
    lineAmt += ((state === 'race' && save.fx && p.boost > 0 ? 1 : 0) - lineAmt) * (1 - Math.exp(-dt * 8)); speedLines($('lines'), lineAmt, clock); R.render(scene, cam);
  } else if (dirty) { dirty = false; R.render(scene, cam); }
}
window.__game = { scene: () => scene, get race() { return race; }, get state() { return state; }, get quality() { return q.key; }, get T() { return T; }, save, R, parts, tilt, input, snd, get gp() { return gp; }, get pod() { return pod; }, outline: () => meshes[racerOf({ id: 0 })].userData.out.visible };
// 傾きの許可でページが開き直されたら、続きから
try { if (sessionStorage.getItem('tiltAsk')) { sessionStorage.removeItem('tiltAsk'); setTimeout(() => { openS('opt'); openTilt(); $('tiltT').textContent = TT.again; }, 0); } } catch { }
// 性能のよさそうな PC だけ「きれい」から始める
if (!matchMedia('(pointer: coarse)').matches && (navigator.hardwareConcurrency || 4) >= 8 && Math.min(devicePixelRatio, 2) * innerWidth < 2600) autoQ = 'high';
document.body.classList.toggle('touch', input.touch); loadCourse(); applyQuality(); title(); $('view').setAttribute('aria-pressed', save.view === 'eye'); last = performance.now(); requestAnimationFrame(frame); alive = true;
