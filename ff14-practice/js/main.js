import { SKILLS, BUFFS, COMMON } from './data.js';
import { GAMEPAD_SETS } from './bindings.js';
import { Sim } from './engine.js';
import { Input } from './input.js';
import { View } from './render.js';

const $ = (id) => document.getElementById(id);
const sim = new Sim({ onLog: addLog });
const input = new Input();
const view = new View($('c'), sim);
const t0 = performance.now(); const nowSec = () => (performance.now() - t0) / 1000;
let flashSlot = null;

// ---- 記録 ----
const logEl = $('log');
function addLog(e) {
  const d = document.createElement('div'); d.className = e.kind;
  d.textContent = `${e.t.toFixed(1)}s ${e.msg}`; logEl.prepend(d);
  while (logEl.children.length > 14) logEl.lastChild.remove();
}

// ---- クロスホットバー表示(2つのかたまり×4スロット) ----
const slotEls = [];
const labels = ['↑', '→', '↓', '←', '△', '○', '×', '□'];
const pos = [[52, 0], [104, 37], [52, 74], [0, 37]];   // 十字/ボタンの菱形配置
for (let c = 0; c < 4; c++) {
  for (let i = 0; i < 4; i++) {
    const el = document.createElement('div'); el.className = 'slot';
    el.style.left = pos[i][0] + 'px'; el.style.top = pos[i][1] + 'px';
    el.innerHTML = '<span class="k"></span><span class="n"></span><span class="t"></span>';
    $('cl' + c).appendChild(el); slotEls[c * 4 + i] = el;
  }
}
function setIds(set) { return GAMEPAD_SETS[set] || []; }

input.onSlot = (set, i) => {
  const id = setIds(set)[i]; if (!id) return;
  sim.tick(nowSec()); sim.press(id); flashSlot = [set, i, nowSec()];
};

// ---- 設定 ----
$('ping').oninput = (e) => { sim.settings.pingMs = +e.target.value; $('pingv').textContent = e.target.value; };
$('radius').onchange = (e) => { sim.enemy.r = +e.target.value; view.buildEnemy(); view.setGuides($('guide').checked, $('rangeguide').checked); };
$('gcd').onchange = (e) => { sim.common.gcd = +e.target.value; };
$('guide').onchange = $('rangeguide').onchange = () => view.setGuides($('guide').checked, $('rangeguide').checked);
$('reset').onclick = () => doReset();
function doReset() { sim.reset(); logEl.innerHTML = ''; view.vx = sim.player.x; view.vz = sim.player.z; sim.tick(nowSec()); sim.now = nowSec(); }

// ---- メインループ ----
let last = performance.now();
function frame() {
  const nowMs = performance.now(), dt = Math.min(0.1, (nowMs - last) / 1000); last = nowMs;
  const now = nowSec(); sim.tick(now);
  const mv = input.poll(nowMs);
  if (input.resetReq) { input.resetReq = false; doReset(); }
  if (input.faceReq) { input.faceReq = false; sim.faceEnemy(); }
  // 画面基準の移動 → ワールド
  const y = view.yaw, fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
  sim.move(fx * mv.y + rx * mv.x, fz * mv.y + rz * mv.x, dt);
  view.render(dt, input.takeCam());
  hud(now);
  requestAnimationFrame(frame);
}

function hud(now) {
  const set = input.currentSet();
  // 何も押していない/L2/R2: 左=L2セット(クラスタ0,1)、右=R2セット(2,3)。LR/WL/WR: 真ん中の2つにそのセットを出す
  const special = set === 'LR' || set === 'WL' || set === 'WR';
  $('setname').textContent = { L2: 'L2', R2: 'R2', LR: 'L2＋R2', WL: 'L2 二回押し', WR: 'R2 二回押し' }[set] || '';
  for (let c = 0; c < 4; c++) {
    const cl = $('cl' + c);
    cl.classList.toggle('off', special && (c === 0 || c === 3));
    cl.classList.toggle('dim', !special && ((set === 'L2' && c >= 2) || (set === 'R2' && c < 2)));
    const bar = special ? set : c < 2 ? 'L2' : 'R2', ids = setIds(bar), part = special ? c - 1 : c % 2;
    if (special && (c === 0 || c === 3)) continue;
    for (let i = 0; i < 4; i++) {
      const idx = part * 4 + i, id = ids[idx] && sim.resolve(ids[idx]), el = slotEls[c * 4 + i], s = id && SKILLS[id];
      el.querySelector('.n').textContent = s ? s.name : '';
      el.querySelector('.k').textContent = labels[idx];
      el.classList.toggle('empty', !s);
      const rem = s ? sim.cdRemain(id) : 0;
      el.classList.toggle('cd', !!s && (rem > 0 || !!sim.blocker(id)));
      el.querySelector('.t').textContent = rem > 0 ? rem.toFixed(rem < 10 ? 1 : 0) : '';
      el.classList.toggle('queued', !!s && sim.resolve(sim.queued || '') === id);
      el.classList.toggle('flash', !!flashSlot && flashSlot[0] === bar && flashSlot[1] === idx && now - flashSlot[2] < 0.15);
    }
  }
  const gRem = Math.max(0, sim.gcdReadyAt - now), lRem = Math.max(0, sim.lockUntil - now);
  $('gcdbar').style.width = (100 * (1 - gRem / sim.common.gcd)) + '%';
  $('lockbar').style.width = Math.min(100, 100 * lRem / 1.5) + '%';
  // バフ・ゲージ
  const b = [];
  for (const id in BUFFS) { const x = sim.buff(id); if (x) b.push(`<span class="buff">${BUFFS[id].name}${x.stacks > 1 ? ' ×' + x.stacks : ''} ${(x.until - now).toFixed(0)}s</span>`); }
  b.push(`<span class="buff">天竜眼 ${sim.gauge.firstmind}/2</span>`);
  $('buffs').innerHTML = b.join('');
  // 状態
  const d = sim.distToEdge(), pp = sim.positional();
  $('sDist').textContent = d.toFixed(1) + ' y' + (d <= sim.common.meleeRange ? '（近接圏内）' : '');
  $('sPos').textContent = { front: '正面', flank: '側面', rear: '背面' }[pp];
  const st = sim.stats;
  $('sGcd').textContent = st.gcdCount; $('sLate').textContent = `${st.gcdLateTotal.toFixed(2)}s / ${st.gcdLateMax.toFixed(2)}s`;
  $('sPosR').textContent = `${st.posOk} / ${st.posNg}`; $('sCombo').textContent = st.comboBreaks; $('sRange').textContent = st.rangeFails || 0;
  $('sTime').textContent = sim.combatStart === null ? '0.0s' : (now - sim.combatStart).toFixed(1) + 's';
  $('padstat').textContent = input.padName ? `ゲームパッド: ${input.padName.slice(0, 48)} ${input.lastBtn}` : 'ゲームパッド: 未接続（ボタンを押すと認識）';
}
doReset();
requestAnimationFrame(frame);
window.__sim = sim; window.__input = input;   // 確認用
