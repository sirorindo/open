// 版2: Firebase Realtime Database を中継に使う（インターネット経由）。
// ログインなし。画面側が「6文字の合言葉(部屋コード)」を作り、iPhoneがそれを入れてつなぐ。
// 裏では「匿名ログイン」(名前も何も聞かない自動ログイン)を使い、Firebaseのルールで形と大きさを制限している。
import { firebaseConfig } from './firebase-config.js';
import {
  initializeApp, getAuth, signInAnonymously, onAuthStateChanged,
  getDatabase, ref, set, onChildAdded, onChildChanged,
} from '../lib/firebase-bundle.js';

export const minInterval = 33;   // 書き込みは最大およそ30回/秒（無料枠にやさしく）
const CODE_RE = /^[a-z0-9]{6}$/;

function overlay(html) {
  let el = document.getElementById('fbauth');
  if (!el) {
    el = document.createElement('div'); el.id = 'fbauth';
    el.style.cssText = 'position:fixed;inset:0;z-index:10;background:#0b1020ee;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font-size:16px;line-height:1.7';
    document.body.appendChild(el);
  }
  el.innerHTML = html; el.style.display = 'flex';
  return el;
}
const hideOverlay = () => { const el = document.getElementById('fbauth'); if (el) el.style.display = 'none'; };

function randomCode() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';   // 見まちがえやすい文字(i l o 0 1)をのぞく
  const a = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(a, (v) => chars[v % chars.length]).join('');
}

export function connect({ role, p: myP = '1', onMessage, onStatus }) {
  return new Promise((resolve) => {
    if (!firebaseConfig.apiKey || !firebaseConfig.databaseURL) {
      overlay('<div>Firebase の設定がまだ入っていません。<br><code>firebase-config.js</code> に設定を入れてください。</div>');
      onStatus('設定なし');
      return;
    }
    // ---- 部屋コード ----
    const url = new URL(location.href);
    let code = (url.searchParams.get('room') || '').toLowerCase();
    if (!CODE_RE.test(code)) {
      if (role === 'viewer') {                       // 画面側: 新しい部屋をつくる
        code = randomCode();
        url.searchParams.set('room', code);
        history.replaceState(null, '', url);
      } else {                                       // iPhone側: コードを入れてもらう
        const el = overlay('<div><p>画面に出ている<br><b>6文字のコード</b>を入れてね</p><input id="roomIn" maxlength="6" autocapitalize="none" autocomplete="off" style="font-size:28px;width:8em;text-align:center;text-transform:lowercase"><p><button id="roomGo">つなぐ</button></p></div>');
        el.querySelector('#roomGo').onclick = () => {
          const c = el.querySelector('#roomIn').value.trim().toLowerCase();
          if (!CODE_RE.test(c)) { el.querySelector('p').textContent = '6文字(英数字)で入れてね'; return; }
          url.searchParams.set('room', c); location.href = url.toString();
        };
        onStatus('コード入力待ち');
        return;
      }
    }
    if (role === 'viewer') {
      const phoneUrl = new URL('phone.html', location.href); phoneUrl.searchParams.set('room', code);
      const box = document.createElement('div');
      box.style.cssText = 'margin-top:6px;font-size:15px';
      box.innerHTML = `部屋コード: <b style="font-size:22px;letter-spacing:.15em">${code}</b><br><span class="mono">iPhoneで開く: ${phoneUrl.href}</span>`;
      (document.querySelector('.hud') || document.body).appendChild(box);
    }

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getDatabase(app);
    onStatus('つないでいます…');
    let started = false, fbHandler = null;
    const base = 'swordShake/rooms/' + code;

    function start() {
      if (started) return; started = true;
      hideOverlay();
      const handle = (snap) => {
        const m = snap.val();
        if (m && m.from !== role && fbHandler) fbHandler(m);
      };
      const r = ref(db, base);
      const onErr = (e) => onStatus('読み取りエラー: ' + e.message);
      onChildAdded(r, handle, onErr);
      onChildChanged(r, handle, onErr);
      onStatus('つながった（Firebase・部屋 ' + code + '）');
      const fbSend = (m) => set(ref(db, base + '/' + m.type + (m.p || '1')), { ...m, from: role })
        .catch((e) => onStatus('書き込みエラー: ' + e.message));
      const rtc = createDirect({ role, myP, fbSend, onMessage, onStatus: (t) => (directText = t) });
      let directText = '';
      // Firebaseから届くメッセージ: つなぎ用(offer/answer)は直通の準備に使い、それ以外はそのまま渡す
      fbHandler = (m) => {
        if (m.type === 'offer' || m.type === 'answer') { rtc.onSignal(m); return; }
        onMessage(m);
      };
      resolve({
        send(m) { if (!rtc.send(m)) fbSend(m); },
        info: () => (rtc.isOpen() ? '直接つなぎ（WebRTC）' : 'Firebase経由' + (directText ? '（' + directText + '）' : '')),
        interval: () => (rtc.isOpen() ? 8 : 33),
      });
      if (role === 'phone') rtc.startOffer();
    }

    onAuthStateChanged(auth, (user) => { if (user) start(); });
    signInAnonymously(auth).catch((e) => onStatus('接続できません: ' + e.code));
  });
}

// ---- 直接つなぎ（WebRTC）。Firebaseは「つなぎ役」(offer/answerの受けわたし)だけに使う ----
// iPhone(offer側) ⇔ 画面(answer側)。つながったら動きのデータは端末どうしで直接流れ、Firebaseを通らない。
// つながらない・切れたときは、これまでどおりFirebase経由に戻る。
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];

function waitIce(pc, ms = 2500) {
  return new Promise((res) => {
    if (pc.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, ms);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });
}

function createDirect({ role, myP, fbSend, onMessage, onStatus }) {
  if (typeof RTCPeerConnection === 'undefined') return { send: () => false, isOpen: () => false, onSignal() {}, startOffer() {} };
  const chans = {};          // viewer: p -> channel, phone: '1つ'
  const pcs = {};
  let myChan = null, offerN = 0, retry = null;

  function wire(ch, p) {
    ch.onopen = () => { chans[p] = ch; if (role === 'phone') myChan = ch; onStatus(''); clearTimeout(retry); };
    ch.onclose = () => { if (chans[p] === ch) delete chans[p]; if (myChan === ch) { myChan = null; if (role === 'phone') scheduleRetry(); } };
    ch.onmessage = (e) => { try { onMessage(JSON.parse(e.data)); } catch (_) {} };
  }

  function scheduleRetry() { clearTimeout(retry); retry = setTimeout(startOffer, 8000); }

  async function startOffer() {          // iPhone側
    try {
      clearTimeout(retry);
      const old = pcs[myP]; if (old) { try { old.close(); } catch (_) {} }
      const pc = new RTCPeerConnection({ iceServers: ICE });
      pcs[myP] = pc;
      const ch = pc.createDataChannel('sword', { ordered: false, maxRetransmits: 0 });
      wire(ch, myP);
      pc.onconnectionstatechange = () => { if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) { myChan = null; scheduleRetry(); } };
      await pc.setLocalDescription(await pc.createOffer());
      await waitIce(pc);
      offerN = Date.now();
      onStatus('直通を準備中');
      fbSend({ type: 'offer', p: myP, n: offerN, sdp: pc.localDescription.sdp });
      scheduleRetry();
    } catch (e) { onStatus('直通なし'); }
  }

  async function onSignal(m) {
    const p = String(m.p || '1');
    try {
      if (role === 'viewer' && m.type === 'offer') {          // 画面側: offerをうけて answer を返す
        const old = pcs[p]; if (old) { try { old.close(); } catch (_) {} }
        const pc = new RTCPeerConnection({ iceServers: ICE });
        pcs[p] = pc;
        pc.ondatachannel = (e) => wire(e.channel, p);
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        await pc.setLocalDescription(await pc.createAnswer());
        await waitIce(pc);
        fbSend({ type: 'answer', p, n: m.n, sdp: pc.localDescription.sdp });
      } else if (role === 'phone' && m.type === 'answer' && p === myP && m.n === offerN) {
        const pc = pcs[myP];
        if (pc && pc.signalingState === 'have-local-offer') await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
      }
    } catch (e) { onStatus('直通なし'); }
  }

  return {
    startOffer, onSignal,
    isOpen: () => (role === 'phone' ? !!(myChan && myChan.readyState === 'open') : false),
    send(m) {
      const ch = role === 'phone' ? myChan : chans[String(m.p || '1')];
      if (!ch || ch.readyState !== 'open') return false;
      try { ch.send(JSON.stringify(m)); return true; } catch (_) { return false; }
    },
  };
}
