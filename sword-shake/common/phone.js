// iPhone側の共通ふるまい。傾きを読んで transport で送る。
import * as THREE from '../lib/three.module.js';
import { quatFromOrientation } from './orientation.js';

export async function startPhone({ connect, title, minInterval = 16 }) {
  const $ = (id) => document.getElementById(id);
  document.title = title; $('title').textContent = title;
  const q = new THREE.Quaternion();
  let seq = 0, sent = 0, sentRate = 0, lastSend = 0, calN = 0, pingId = 0, rtt = null, rttHist = [];
  const pending = new Map();
  const params = new URLSearchParams(location.search);
  const P = params.get('p') === '2' ? '2' : '1';      // 1人目 / 2人目
  // ---- 安全の注意書き（確認するまで「はじめる」を押せない）----
  const startBtn = $('start');
  startBtn.disabled = true; startBtn.style.opacity = 0.4;
  const box = document.createElement('div');
  box.style.cssText = 'background:#3a1d1d;border:2px solid #ff6b6b;border-radius:12px;padding:12px 14px;margin:10px 0;line-height:1.8;font-size:15px';
  box.innerHTML = `<b style="color:#ffb3b3">⚠ あそぶ前に かならず</b><ul style="margin:6px 0 6px 1.2em;padding:0">
    <li>スマホの <b>ストラップを手首に</b>つける（とんでいくと あぶない）</li>
    <li>まわりに <b>だれもいない・ものがない</b> ひろさ（りょううでを ひろげて あたらない）</li>
    <li><b>つよく ふりすぎない</b>。ゲームは かるく ふれば うごきます</li>
    <li>こどもは <b>おとなと いっしょに</b></li></ul>
    <label style="display:block;font-size:16px"><input type="checkbox" id="safeOk" style="width:22px;height:22px;vertical-align:middle"> かくにんした</label>`;
  startBtn.parentNode.insertBefore(box, startBtn);
  box.querySelector('#safeOk').onchange = (e) => { startBtn.disabled = !e.target.checked; startBtn.style.opacity = e.target.checked ? 1 : 0.4; };
  // ---- 1人目 / 2人目 ----
  const who = document.createElement('p');
  who.innerHTML = `いま: <b>${P}人目</b> （<a href="#" id="swp" style="color:#7fb0ff">${P === '1' ? '2' : '1'}人目にきりかえ</a>）`;
  startBtn.parentNode.insertBefore(who, box);
  who.querySelector('#swp').onclick = (e) => { e.preventDefault(); const u = new URL(location.href); u.searchParams.set('p', P === '1' ? '2' : '1'); location.href = u.toString(); };

  $('secure').textContent = window.isSecureContext ? 'https: OK（安全な接続）' : 'https ではありません → 傾きセンサーが使えません';

  const link = await connect({
    role: 'phone', p: P,
    onStatus: (s) => { $('conn').textContent = s; },
    onMessage: (m) => {
      if (m.type === 'pong' && String(m.p || '1') === P && pending.has(m.id)) {
        const r = performance.now() - pending.get(m.id); pending.delete(m.id);
        rtt = r; rttHist.push(r); if (rttHist.length > 20) rttHist.shift();
        const avg = rttHist.reduce((a, b) => a + b, 0) / rttHist.length;
        $('rtt').textContent = `往復 ${r.toFixed(0)}ms（平均 ${avg.toFixed(0)}ms） → 片道のめやす ${(avg / 2).toFixed(0)}ms` + (link && link.info ? '　［' + link.info() + '］' : '');
      }
    },
  });

  let trailing = null;
  function sendNow(now) {
    lastSend = now;
    link.send({ type: 'q', p: P, q: [q.x, q.y, q.z, q.w].map((v) => Math.round(v * 10000) / 10000), seq: seq++, t: now });
    sent++;
  }
  function onOrient(e) {
    if (e.alpha == null) return;
    quatFromOrientation(e.alpha, e.beta, e.gamma, q);
    $('angles').textContent = `alpha ${e.alpha.toFixed(0)}  beta ${e.beta.toFixed(0)}  gamma ${e.gamma.toFixed(0)}`;
    const now = performance.now();
    const mi = (link.interval && link.interval()) || minInterval;
    if (now - lastSend >= mi) { sendNow(now); return; }
    // 送りすぎない(版ごとに上限が違う)。ただし最後の1つは必ず送る（止まったときに古い向きで残らないように）
    clearTimeout(trailing);
    trailing = setTimeout(() => sendNow(performance.now()), mi);
  }

  $('start').onclick = async () => {
    try {
      // iOS は「ボタンを押した直後」に許可をもらう決まり
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== 'granted') { $('msg').textContent = '許可されませんでした。Safariを開き直してもう一度ためしてください。'; return; }
      }
      window.addEventListener('deviceorientation', onOrient);
      try { await navigator.wakeLock?.request('screen'); } catch (_) { /* 画面が消えない工夫。なくても動く */ }
      $('start').style.display = 'none'; $('run').style.display = 'block';
      $('msg').textContent = 'スマホのうえのふちを剣の先にして、にぎってふってみてね。';
    } catch (err) { $('msg').textContent = 'エラー: ' + err.message; }
  };
  $('cal').onclick = () => link.send({ type: 'cal', p: P, n: ++calN + Date.now() % 100000 });

  setInterval(() => { sentRate = sent; sent = 0; $('rate').textContent = `送信 ${sentRate}回/秒`; }, 1000);
  setInterval(() => { const id = ++pingId; pending.set(id, performance.now()); link.send({ type: 'ping', p: P, id, t: performance.now() }); if (pending.size > 50) pending.clear(); }, 1000);
}
