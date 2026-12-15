// iPhone側の共通ふるまい。傾きを読んで transport で送る。
import * as THREE from '../lib/three.module.js';
import { quatFromOrientation } from './orientation.js';

export async function startPhone({ connect, title, minInterval = 16 }) {
  const $ = (id) => document.getElementById(id);
  document.title = title; $('title').textContent = title;
  const q = new THREE.Quaternion();
  let seq = 0, sent = 0, sentRate = 0, lastSend = 0, calN = 0, pingId = 0, rtt = null, rttHist = [];
  const pending = new Map();

  $('secure').textContent = window.isSecureContext ? 'https: OK（安全な接続）' : 'https ではありません → 傾きセンサーが使えません';

  const link = await connect({
    role: 'phone',
    onStatus: (s) => { $('conn').textContent = s; },
    onMessage: (m) => {
      if (m.type === 'pong' && pending.has(m.id)) {
        const r = performance.now() - pending.get(m.id); pending.delete(m.id);
        rtt = r; rttHist.push(r); if (rttHist.length > 20) rttHist.shift();
        const avg = rttHist.reduce((a, b) => a + b, 0) / rttHist.length;
        $('rtt').textContent = `往復 ${r.toFixed(0)}ms（平均 ${avg.toFixed(0)}ms） → 片道のめやす ${(avg / 2).toFixed(0)}ms`;
      }
    },
  });

  let trailing = null;
  function sendNow(now) {
    lastSend = now;
    link.send({ type: 'q', q: [q.x, q.y, q.z, q.w].map((v) => Math.round(v * 10000) / 10000), seq: seq++, t: now });
    sent++;
  }
  function onOrient(e) {
    if (e.alpha == null) return;
    quatFromOrientation(e.alpha, e.beta, e.gamma, q);
    $('angles').textContent = `alpha ${e.alpha.toFixed(0)}  beta ${e.beta.toFixed(0)}  gamma ${e.gamma.toFixed(0)}`;
    const now = performance.now();
    if (now - lastSend >= minInterval) { sendNow(now); return; }
    // 送りすぎない(版ごとに上限が違う)。ただし最後の1つは必ず送る（止まったときに古い向きで残らないように）
    clearTimeout(trailing);
    trailing = setTimeout(() => sendNow(performance.now()), minInterval);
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
  $('cal').onclick = () => link.send({ type: 'cal', n: ++calN + Date.now() % 100000 });

  setInterval(() => { sentRate = sent; sent = 0; $('rate').textContent = `送信 ${sentRate}回/秒`; }, 1000);
  setInterval(() => { const id = ++pingId; pending.set(id, performance.now()); link.send({ type: 'ping', id, t: performance.now() }); if (pending.size > 50) pending.clear(); }, 1000);
}
