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

export function connect({ role, onMessage, onStatus }) {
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
    let started = false;
    const base = 'swordShake/rooms/' + code;

    function start() {
      if (started) return; started = true;
      hideOverlay();
      const handle = (snap) => {
        const m = snap.val();
        if (m && m.from !== role) onMessage(m);
      };
      const r = ref(db, base);
      const onErr = (e) => onStatus('読み取りエラー: ' + e.message);
      onChildAdded(r, handle, onErr);
      onChildChanged(r, handle, onErr);
      onStatus('つながった（Firebase・部屋 ' + code + '）');
      resolve({
        send(m) {
          set(ref(db, base + '/' + m.type + (m.p || '1')), { ...m, from: role })
            .catch((e) => onStatus('書き込みエラー: ' + e.message));
        },
      });
    }

    onAuthStateChanged(auth, (user) => { if (user) start(); });
    signInAnonymously(auth).catch((e) => onStatus('接続できません: ' + e.code));
  });
}
