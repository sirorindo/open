// セーブを まもる しくみ（monster-collect と scan-motion で おなじ ファイルを つかう）
// ・書くまえに、ひとつ前の セーブを「.prev」に、6時間に1回「.snap」に のこす（まちがいで けしても もどせる）
// ・読めない セーブは けさずに「.broken」に よけておく
// ・「ひきつぎコード」で、Safari・ホーム画面・アプリ内ブラウザの あいだや、機種へんこうでも データを うつせる
// ・失敗しても ゲームは とめない（すべて try/catch）
(() => {
  'use strict';
  const LS = () => { try { return window.localStorage; } catch (e) { return null; } };
  const SNAP_MS = 6 * 3600 * 1000;
  const get = k => { try { return LS().getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { LS().setItem(k, v); return true; } catch (e) { return false; } };
  const parse = s => { try { return JSON.parse(s); } catch (e) { return undefined; } };

  const SS = window.SaveSafe = {
    keys: [],
    // 書く：いまの中身を .prev に、6時間ぶん たったら .snap にも のこしてから、あたらしいのを書く
    set(key, str) {
      const cur = get(key);
      if (cur && cur !== str) {
        put(key + '.prev', cur);
        const t = +get(key + '.snapAt') || 0;
        if (Date.now() - t > SNAP_MS) { if (put(key + '.snap', cur)) put(key + '.snapAt', String(Date.now())); }
      }
      return put(key, str);
    },
    // 読む：本体 → .prev → .snap の じゅんで、check(parsed) が通る さいしょの もの
    load(key, check) {
      const list = [[key, get(key)], [key + '.prev', get(key + '.prev')], [key + '.snap', get(key + '.snap')]];
      const main = list[0][1];
      for (const [name, raw] of list) {
        if (!raw) continue;
        const j = parse(raw);
        let ok = false;
        try { ok = j !== undefined && check(j); } catch (e) { ok = false; }
        if (ok) {
          if (name !== key && main) put(key + '.broken', main); // 本体が こわれていたら よけておく
          if (name !== key) SS.restored = name;
          return j;
        }
      }
      if (main) put(key + '.broken', main);
      return undefined;
    },
    // ぜんぶ けす前に ひかえを とる（けす操作用）
    backupThenRemove(key) { const cur = get(key); if (cur) put(key + '.erased', cur); try { const l = LS(); l.removeItem(key); l.removeItem(key + '.prev'); l.removeItem(key + '.snap'); } catch (e) {} },
    persist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} },

    // ---- ひきつぎコード ----
    exportCode(keys) {
      const o = { app: 'sirorindo-save', v: 1, t: Date.now(), d: {} };
      keys.forEach(k => { const v = get(k); if (v != null) o.d[k] = v; });
      return btoa(unescape(encodeURIComponent(JSON.stringify(o))));
    },
    importCode(code, keys) {
      let o;
      try { o = JSON.parse(decodeURIComponent(escape(atob(code.replace(/\s+/g, ''))))); } catch (e) { return { ok: false, why: 'コードが よめないよ' }; }
      if (!o || o.app !== 'sirorindo-save' || !o.d) return { ok: false, why: 'コードが ちがうよ' };
      const ks = Object.keys(o.d).filter(k => keys.includes(k));
      if (!ks.length) return { ok: false, why: 'この ゲームの データが ないよ' };
      for (const k of ks) if (parse(o.d[k]) === undefined) return { ok: false, why: 'コードが こわれてるよ' };
      ks.forEach(k => SS.set(k, o.d[k])); // いまの データは .prev に のこる
      return { ok: true, n: ks.length };
    },

    // ---- 画面 ----
    // opts: { keys:[…], mainKey, count(parsed)->文字, parent }
    mount(opts) {
      try {
        const keys = opts.keys, mainKey = opts.mainKey;
        const wrap = document.createElement('div');
        wrap.style.cssText = opts.float ? 'position:' + (opts.fixed ? 'fixed' : 'absolute') + ';right:10px;bottom:' + opts.float + ';z-index:30' : 'text-align:center;margin:10px 0 4px';
        wrap.innerHTML = '<button type="button" aria-label="データの ひきつぎ・ほぞん" style="font:inherit;font-size:' + (opts.float ? '22px;width:48px;height:48px;padding:0;border-radius:50%' : '14px;padding:8px 14px;border-radius:12px') + ';border:1px solid #0003;background:#fffd;color:#345;min-height:44px">' + (opts.float ? '💾' : '💾 データの ひきつぎ・ほぞん') + '</button>';
        const dlg = document.createElement('div');
        dlg.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000a;display:none;align-items:center;justify-content:center;padding:12px;overflow:auto';
        dlg.innerHTML = '<div style="background:#fff;color:#223;border-radius:16px;padding:16px;max-width:460px;width:100%;max-height:92vh;overflow:auto;font-size:15px;line-height:1.5;box-sizing:border-box">'
          + '<b style="font-size:17px">データの ひきつぎ・ほぞん</b>'
          + '<p style="margin:6px 0;font-size:13px">ゲームの データは、この ブラウザの なかに ほぞん されているよ。ちがう ブラウザ（Safari・ホーム画面・アプリの中）では べつの ばしょに なるので、コードで うつせるよ。</p>'
          + '<div data-s style="font-size:13px;background:#f3f6fa;border-radius:8px;padding:6px 8px;margin:6px 0"></div>'
          + '<b style="font-size:14px">① いまの データを コードに する</b>'
          + '<textarea data-out readonly rows="3" style="width:100%;box-sizing:border-box;font-size:12px"></textarea>'
          + '<div><button data-copy style="font:inherit;padding:8px 12px;min-height:44px">コピーする</button></div>'
          + '<b style="font-size:14px;display:block;margin-top:10px">② コードを はって もどす</b>'
          + '<textarea data-in rows="3" placeholder="ここに コードを はる" style="width:100%;box-sizing:border-box;font-size:12px"></textarea>'
          + '<div><button data-imp style="font:inherit;padding:8px 12px;min-height:44px">この コードで もどす</button></div>'
          + '<div data-msg style="color:#b00;font-size:13px;min-height:18px;margin-top:4px"></div>'
          + '<div data-bk style="margin-top:6px"></div>'
          + '<div style="text-align:right;margin-top:8px"><button data-x style="font:inherit;padding:8px 14px;min-height:44px">とじる</button></div></div>';
        document.body.appendChild(dlg);
        const q = s => dlg.querySelector(s), msg = t => { q('[data-msg]').textContent = t; };
        const sum = k => { const raw = get(k); if (!raw) return null; const j = parse(raw); return j === undefined ? 'こわれている' : (opts.count ? opts.count(j) : 'あり'); };
        const refresh = () => {
          q('[data-s]').innerHTML = 'いま：' + (sum(mainKey) || 'データなし') + '<br>ひとつ前：' + (sum(mainKey + '.prev') || 'なし') + ' ／ すこし前：' + (sum(mainKey + '.snap') || 'なし');
          q('[data-out]').value = SS.exportCode(keys);
          const bk = q('[data-bk]'); bk.innerHTML = '';
          [['.prev', 'ひとつ前の データに もどす'], ['.snap', 'すこし前の データに もどす'], ['.broken', 'こわれて よけておいた データを ためす'], ['.erased', 'けした データに もどす']].forEach(([suf, label]) => {
            const s = sum(mainKey + suf); if (!s) return;
            const b = document.createElement('button'); b.type = 'button'; b.textContent = label + '（' + s + '）';
            b.style.cssText = 'display:block;font:inherit;font-size:13px;padding:8px;margin:4px 0;min-height:44px;width:100%';
            b.addEventListener('click', () => { const raw = get(mainKey + suf); if (!raw || parse(raw) === undefined) { msg('この データは よめないよ'); return; } SS.set(mainKey, raw); location.reload(); });
            bk.appendChild(b);
          });
        };
        wrap.firstChild.addEventListener('click', () => { msg(''); refresh(); dlg.style.display = 'flex'; });
        q('[data-x]').addEventListener('click', () => { dlg.style.display = 'none'; });
        q('[data-copy]').addEventListener('click', async () => {
          const t = q('[data-out]'); t.focus(); t.select();
          try { await navigator.clipboard.writeText(t.value); msg(''); q('[data-copy]').textContent = 'コピーしたよ！'; } catch (e) { try { document.execCommand('copy'); q('[data-copy]').textContent = 'コピーしたよ！'; } catch (e2) { msg('えらんだ ぶぶんを ながおししてコピーしてね'); } }
        });
        q('[data-imp]').addEventListener('click', () => {
          const code = q('[data-in]').value.trim(); if (!code) { msg('コードを はってね'); return; }
          const r = SS.importCode(code, keys);
          if (!r.ok) { msg(r.why); return; }
          location.reload();
        });
        (opts.parent || document.body).appendChild(wrap);
        return wrap;
      } catch (e) { /* ゲームは とめない */ }
    }
  };
  SS.persist();
})();
