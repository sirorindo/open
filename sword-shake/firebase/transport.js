// 版2: Firebase Realtime Database を中継に使う（インターネット経由・Googleログインした本人だけ）
import { firebaseConfig } from './firebase-config.js';
import {
  initializeApp, getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged,
  getDatabase, ref, set, onChildAdded, onChildChanged,
} from '../lib/firebase-bundle.js';

export const minInterval = 33;   // 書き込みは最大およそ30回/秒（無料枠にやさしく）
const ROOM = 'swordShake/main';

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

export function connect({ role, onMessage, onStatus }) {
  return new Promise((resolve) => {
    if (!firebaseConfig.apiKey || !firebaseConfig.databaseURL) {
      overlay('<div>Firebase の設定がまだ入っていません。<br>手順書の STEP 5 で <code>firebase-config.js</code> に設定を貼ってください。</div>');
      onStatus('設定なし');
      return;
    }
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getDatabase(app);
    onStatus('ログイン待ち');
    let started = false;

    function start() {
      if (started) return; started = true;
      hideOverlay();
      const base = ROOM;
      const handle = (snap) => {
        const m = snap.val();
        if (m && m.from !== role) onMessage(m);
      };
      const r = ref(db, base);
      onChildAdded(r, handle, (e) => onStatus('読み取りエラー: ' + e.message));
      onChildChanged(r, handle, (e) => onStatus('読み取りエラー: ' + e.message));
      onStatus('つながった（Firebase）');
      resolve({
        send(m) {
          set(ref(db, base + '/' + m.type), { ...m, from: role })
            .catch((e) => onStatus('書き込みエラー: ' + e.message + '（ルールを確認）'));
        },
      });
    }

    onAuthStateChanged(auth, (user) => {
      if (user) { start(); return; }
      const el = overlay('<div><p>Google でログインしてください<br>（Firebaseの「ルール」で許可した本人だけが使えます）</p><button id="fbLogin">Googleでログイン</button><p id="fbErr" class="mono"></p></div>');
      el.querySelector('#fbLogin').onclick = async () => {
        try { await signInWithPopup(auth, new GoogleAuthProvider()); }
        catch (e) { el.querySelector('#fbErr').textContent = 'ログインできませんでした: ' + e.code; }
      };
    });
  });
}
