/* はっきりじゅもん・じゅもんバトル 共通の「絵・粒・音」。保存データとお題には触らない（音の設定だけ新しいキーに持つ） */
(function () {
  var TAU = Math.PI * 2, calm = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var INK = "#241a4d";

  /* ===== 音：全部 master 1つに通す ===== */
  var MUTE_KEY = "hakkiri-sound-v1", muted = false, ac = null, master = null;
  try { muted = localStorage.getItem(MUTE_KEY) === "off"; } catch (e) {}
  function unlock() {   /* 必ずタップの中から呼ぶ */
    try {
      if (!ac) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); master = ac.createGain(); master.gain.value = muted ? 0 : .16; master.connect(ac.destination); }
      if (ac.state !== "running") { var p = ac.resume(); if (p && p.catch) p.catch(function () {}); }
    } catch (e) {}
  }
  function tone(f, at, len, type, vol, to) {
    var t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type || "triangle"; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol || .7, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + len + .02);
  }
  var SOUND = {
    tap: function () { tone(660, 0, .09, "sine", .5, 880); },
    cast: function () { tone(420, 0, .3, "sine", .5, 1500); },
    hit: function () { tone(784, 0, .1, "triangle", .7); tone(1175, .08, .22, "triangle", .7); tone(180, 0, .14, "sine", .8, 70); },
    down: function () { [659, 784, 988, 1319].forEach(function (f, i) { tone(f, i * .1, .28, "triangle", .6); }); },
    oops: function () { tone(330, 0, .2, "sine", .5, 260); },
    boss: function () { tone(110, 0, .5, "triangle", .8, 70); tone(165, .3, .5, "triangle", .6, 98); },
    star: function () { tone(988, 0, .1, "triangle", .55); tone(1480, .07, .3, "triangle", .55); },
    boom: function () { tone(150, 0, .5, "triangle", 1, 45); tone(523, .1, .25, "triangle", .45); tone(784, .2, .3, "triangle", .45); },
    crack: function () { tone(1760, 0, .06, "triangle", .5); tone(1320, .05, .07, "triangle", .5); tone(2093, .1, .16, "sine", .4); },
    wave: function () { tone(240, 0, .5, "sine", .6, 620); tone(620, .45, .5, "sine", .45, 200); },
    boing: function () { tone(260, 0, .16, "sine", .7, 620); tone(620, .14, .2, "sine", .5, 420); },
    found: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, i * .08, .26, "triangle", .5); }); },
    win: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, i * .13, i === 5 ? .7 : .22, "triangle", .55); if (i === 5) { tone(659, i * .13, .7, "sine", .4); tone(1319, i * .13, .7, "sine", .25); } }); }
  };
  function play(n) { if (muted || !ac || ac.state !== "running" || document.hidden) return; try { SOUND[n](); } catch (e) {} }
  document.addEventListener("visibilitychange", function () { if (!ac) return; try { var p = document.hidden ? ac.suspend() : ac.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} });
  function muteButton(b) {
    function d() { b.textContent = muted ? "🔇" : "🔊"; b.setAttribute("aria-label", muted ? "おとを だす" : "おとを けす"); b.setAttribute("aria-pressed", muted ? "true" : "false"); }
    b.addEventListener("click", function () { muted = !muted; unlock(); if (master) master.gain.value = muted ? 0 : .16; try { localStorage.setItem(MUTE_KEY, muted ? "off" : "on"); } catch (e) {} d(); play("tap"); }); d();
  }

  /* ===== かんばん（Canvas）の大きさ合わせ ===== */
  function fit(cv) {
    var d = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w * d), H = Math.round(h * d), changed = false;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; changed = true; }
    var c = cv.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); return { c: c, w: w, h: h, d: d, changed: changed };
  }
  function ell(c, x, y, rx, ry, r) { c.beginPath(); c.ellipse(x, y, rx, ry, r || 0, 0, TAU); }
  function star(c, x, y, r, rot, col) { c.beginPath(); for (var i = 0; i < 10; i++) { var a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = col; c.fill(); }
  function grad(c, y0, y1, a, b) { var g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

  /* ===== 夜の森とおしろ。止まっている部分は1回だけ描いて使い回す ===== */
  var cache = {};
  /* ステージごとの けしき。動かない部分は1回だけ描く */
  function hill(g, w, h, y, amp, f, p, col) { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (var i = 0; i <= 30; i++) g.lineTo(w * i / 30, y - Math.sin(i / 30 * f + p) * amp); g.lineTo(w, h); g.closePath(); g.fill(); }
  function cloud(g, x, y, r) { ell(g, x, y, r * 1.5, r * .55); g.fill(); ell(g, x - r * .5, y - r * .35, r * .6, r * .55); g.fill(); ell(g, x + r * .35, y - r * .5, r * .75, r * .7); g.fill(); }
  function fir(g, x, y, k, col, snow) { for (var i = 0; i < 3; i++) { g.fillStyle = col; g.beginPath(); g.moveTo(x - (26 - i * 6) * k, y - i * 20 * k); g.lineTo(x, y - (38 + i * 20) * k); g.lineTo(x + (26 - i * 6) * k, y - i * 20 * k); g.fill(); if (snow) { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x - (12 - i * 2) * k, y - (22 + i * 20) * k); g.lineTo(x, y - (39 + i * 20) * k); g.lineTo(x + (12 - i * 2) * k, y - (22 + i * 20) * k); g.quadraticCurveTo(x + 4 * k, y - (28 + i * 20) * k, x, y - (22 + i * 20) * k); g.quadraticCurveTo(x - 5 * k, y - (28 + i * 20) * k, x - (12 - i * 2) * k, y - (22 + i * 20) * k); g.fill(); } } }
  var THEME = {
    meadow: { still: function (g, w, h, y, s) {
      g.fillStyle = grad(g, 0, y, "#3f9fe8", "#c9f0ff"); g.fillRect(0, 0, w, h); var sx = w * .84, sy = h * .2, i; g.fillStyle = "#fff6b833"; ell(g, sx, sy, 62 * s, 62 * s); g.fill(); g.fillStyle = "#ffe45c"; ell(g, sx, sy, 32 * s, 32 * s); g.fill();
      g.fillStyle = "#ffffffd9"; cloud(g, w * .16, h * .24, 28 * s); cloud(g, w * .5, h * .14, 20 * s); cloud(g, w * .68, h * .38, 24 * s);
      hill(g, w, h, y - 34 * s, 20 * s, 5, .5, "#8fd98a"); hill(g, w, h, y - 10 * s, 18 * s, 7, 2.4, "#62c26c");
      var mx = w * .24, my = y - 24 * s; g.fillStyle = "#fff4dc"; g.beginPath(); g.moveTo(mx - 15 * s, my); g.lineTo(mx - 9 * s, my - 56 * s); g.lineTo(mx + 9 * s, my - 56 * s); g.lineTo(mx + 15 * s, my); g.fill(); g.fillStyle = "#e8584f"; g.beginPath(); g.moveTo(mx - 13 * s, my - 54 * s); g.lineTo(mx, my - 72 * s); g.lineTo(mx + 13 * s, my - 54 * s); g.fill(); g.fillStyle = "#8a5a3c"; g.fillRect(mx - 4 * s, my - 15 * s, 8 * s, 15 * s);
      for (i = 0; i < 5; i++) { var tx = w * (.52 + i * .105), ty = y - (i % 2 ? 4 : 14) * s; g.fillStyle = "#8a5a3c"; g.fillRect(tx - 3 * s, ty - 12 * s, 6 * s, 14 * s); g.fillStyle = i % 2 ? "#3fa45a" : "#4db866"; ell(g, tx, ty - 25 * s, 16 * s, 17 * s); g.fill(); g.fillStyle = "#ff7a6b"; ell(g, tx - 5 * s, ty - 24 * s, 2.6 * s, 2.6 * s); g.fill(); ell(g, tx + 6 * s, ty - 30 * s, 2.6 * s, 2.6 * s); g.fill(); }
      hill(g, w, h, y + 4, 6 * s, 6, 0, "#46ad58"); for (i = 0; i < 34; i++) { var x = (i * 97 % 100) / 100 * w, yy = y + (h - y) * (.16 + (i * 53 % 80) / 100); g.fillStyle = ["#fff", "#ffe45c", "#ff9ac6"][i % 3]; for (var k = 0; k < 4; k++) { ell(g, x + Math.cos(k * 1.57) * 2.6 * s, yy + Math.sin(k * 1.57) * 2.6 * s, 2 * s, 2 * s); g.fill(); } }
    }, live: function (c, w, h, y, s, t) {
      var mx = w * .24, my = y - 80 * s; c.save(); c.translate(mx, my); c.rotate(t * .5); c.fillStyle = "#fff"; c.strokeStyle = "#b98d5c"; c.lineWidth = 2; for (var i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.rect(2, -7 * s, 34 * s, 10 * s); c.fill(); c.stroke(); } c.restore();
      for (i = 0; i < 3; i++) { var bx = (t * 18 + i * w * .37) % (w + 40) - 20, by = y - 20 * s + Math.sin(t * 2 + i * 2) * 14 * s + i * 14, f = Math.abs(Math.sin(t * 8 + i)) * .8 + .2; c.fillStyle = ["#ff9ac6", "#ffe45c", "#fff"][i]; ell(c, bx - 4 * s * f, by, 4.5 * s * f, 6 * s); c.fill(); ell(c, bx + 4 * s * f, by, 4.5 * s * f, 6 * s); c.fill(); }
    } },
    sea: { still: function (g, w, h, y, s) {
      g.fillStyle = grad(g, 0, h, "#4fd8e8", "#0c4a94"); g.fillRect(0, 0, w, h); var i, k; g.fillStyle = "#ffffff1c"; for (i = 0; i < 5; i++) { var a = w * (.04 + i * .22); g.beginPath(); g.moveTo(a, 0); g.lineTo(a + w * .07, 0); g.lineTo(a + w * .02, h); g.lineTo(a - w * .13, h); g.fill(); }
      hill(g, w, h, y - 26 * s, 26 * s, 8, 1, "#1766a8"); hill(g, w, h, y - 4 * s, 16 * s, 11, 3, "#12568f");
      /* しずんだ ふね */ g.save(); g.translate(w * .3, y - 4 * s); g.rotate(-.16); g.fillStyle = "#6d4a52"; g.beginPath(); g.moveTo(-52 * s, -24 * s); g.lineTo(52 * s, -24 * s); g.quadraticCurveTo(44 * s, 10 * s, 24 * s, 12 * s); g.lineTo(-30 * s, 12 * s); g.closePath(); g.fill(); g.fillRect(-4 * s, -84 * s, 6 * s, 62 * s); g.fillStyle = "#e9dcc0cc"; g.beginPath(); g.moveTo(6 * s, -80 * s); g.quadraticCurveTo(44 * s, -58 * s, 6 * s, -34 * s); g.fill(); g.fillStyle = "#ffd86b"; [-24, 0, 24].forEach(function (q) { ell(g, q * s, -9 * s, 5 * s, 5 * s); g.fill(); }); g.restore();
      hill(g, w, h, y + 6, 6 * s, 9, 1, "#f1d48c"); [["#ff7f9c", .08], ["#ffa65c", .62], ["#d68bff", .9], ["#ff7f9c", .74]].forEach(function (q) { g.strokeStyle = q[0]; g.lineCap = "round"; g.lineWidth = 8 * s; var x = w * q[1], b = y + 14 * s; g.beginPath(); g.moveTo(x, b); g.lineTo(x, b - 46 * s); g.moveTo(x, b - 16 * s); g.lineTo(x - 18 * s, b - 36 * s); g.moveTo(x, b - 22 * s); g.lineTo(x + 17 * s, b - 42 * s); g.stroke(); });
      for (i = 0; i < 16; i++) { g.fillStyle = ["#e2bd70", "#fff3d0"][i % 2]; ell(g, (i * 61 % 100) / 100 * w, y + (h - y) * (.3 + (i * 37 % 60) / 100), 5 * s, 2.4 * s); g.fill(); }
    }, live: function (c, w, h, y, s, t) {
      var i, k; c.lineCap = "round"; c.strokeStyle = "#2fbf86"; c.lineWidth = 7 * s; for (i = 0; i < 7; i++) { var x = w * [.02, .14, .19, .5, .55, .83, .97][i], len = (60 + i * 23 % 50) * s; c.beginPath(); for (k = 0; k <= 6; k++) c.lineTo(x + Math.sin(k * .9 + t * 1.6 + i) * k * 1.8 * s, y + 14 * s - len * k / 6); c.stroke(); }
      for (i = 0; i < 4; i++) { var dir = i % 2 ? -1 : 1, fx = (t * (22 + i * 7) + i * w * .3) % (w + 80) - 40; if (dir < 0) fx = w - fx; var fy = h * (.2 + i * .13) + Math.sin(t + i) * 8; c.fillStyle = ["#ffd35c", "#ff9c7a", "#b9f2ff", "#ff9ac6"][i]; ell(c, fx, fy, 13 * s, 7.5 * s); c.fill(); c.beginPath(); c.moveTo(fx - dir * 10 * s, fy); c.lineTo(fx - dir * 22 * s, fy - 7 * s); c.lineTo(fx - dir * 22 * s, fy + 7 * s); c.fill(); c.fillStyle = INK; ell(c, fx + dir * 6 * s, fy - 2 * s, 1.7 * s, 1.7 * s); c.fill(); }
      c.strokeStyle = "#ffffffb0"; c.lineWidth = 2; for (i = 0; i < 14; i++) { var by = h - ((t * 26 + i * 71) % (h + 20)); ell(c, (i * 149 % 100) / 100 * w + Math.sin(t * 2 + i) * 5, by, 3 + i % 4 * 2, 3 + i % 4 * 2); c.stroke(); }
    } },
    volcano: { still: function (g, w, h, y, s) {
      var sky = g.createLinearGradient(0, 0, 0, y); sky.addColorStop(0, "#3a1237"); sky.addColorStop(.55, "#93283f"); sky.addColorStop(1, "#ff8a45"); g.fillStyle = sky; g.fillRect(0, 0, w, h); var i, cx = w * .5, top = h * .3, b = y + 8;
      g.fillStyle = "#5c2440aa"; cloud(g, w * .16, h * .2, 34 * s); cloud(g, w * .85, h * .16, 38 * s);
      g.fillStyle = "#6b2a3e"; [[.12, .3], [.88, .36], [.72, .22]].forEach(function (q) { g.beginPath(); g.moveTo(w * q[0] - 90 * s, b); g.lineTo(w * q[0], b - h * q[1]); g.lineTo(w * q[0] + 90 * s, b); g.fill(); });
      g.fillStyle = "#ffb03a55"; ell(g, cx, top, 90 * s, 60 * s); g.fill(); g.fillStyle = "#4c1c35"; g.beginPath(); g.moveTo(cx - 170 * s, b); g.quadraticCurveTo(cx - 62 * s, b - (b - top) * .5, cx - 38 * s, top); g.lineTo(cx + 38 * s, top); g.quadraticCurveTo(cx + 62 * s, b - (b - top) * .5, cx + 170 * s, b); g.fill();
      g.fillStyle = "#ff7a2b"; g.beginPath(); g.moveTo(cx - 38 * s, top); g.quadraticCurveTo(cx, top + 12 * s, cx + 38 * s, top); g.lineTo(cx + 40 * s, top + 26 * s); g.quadraticCurveTo(cx + 34 * s, top + 56 * s, cx + 26 * s, top + 26 * s); g.quadraticCurveTo(cx + 16 * s, top + 22 * s, cx + 14 * s, top + 50 * s); g.quadraticCurveTo(cx + 16 * s, top + 96 * s, cx + 2 * s, top + 92 * s); g.quadraticCurveTo(cx - 8 * s, top + 60 * s, cx - 10 * s, top + 26 * s); g.quadraticCurveTo(cx - 24 * s, top + 64 * s, cx - 42 * s, top + 24 * s); g.fill(); g.fillStyle = "#ffd35c"; ell(g, cx, top + 2 * s, 34 * s, 6 * s); g.fill();
      hill(g, w, h, y + 4, 7 * s, 9, 1, "#3c1a30"); g.strokeStyle = "#ff8a2b"; g.lineWidth = 5 * s; g.lineCap = "round"; for (i = 0; i < 6; i++) { var x = w * (.06 + i * .17), yy = y + (h - y) * (.25 + (i % 3) * .2); g.beginPath(); g.moveTo(x, yy); g.lineTo(x + 18 * s, yy + 7 * s); g.lineTo(x + 32 * s, yy - 2 * s); g.lineTo(x + 52 * s, yy + 6 * s); g.stroke(); }
      [.03, .1, .9, .97].forEach(function (q, k) { g.fillStyle = "#2a1226"; g.beginPath(); g.moveTo(w * q - 16 * s, y + 12); g.lineTo(w * q - 4 * s, y - (44 + k * 9) * s); g.lineTo(w * q + 6 * s, y - 34 * s); g.lineTo(w * q + 17 * s, y + 12); g.fill(); });
    }, live: function (c, w, h, y, s, t) {
      var i, cx = w * .5, top = h * .3; for (i = 0; i < 9; i++) { var k = (t * .55 + i / 9) % 1, dx = (i - 4) * 15 * s; c.globalAlpha = 1 - k; c.fillStyle = i % 2 ? "#ffd35c" : "#ff7a2b"; ell(c, cx + dx * k * 2, top - Math.sin(k * 2.6) * 60 * s, (7 - k * 4) * s, (7 - k * 4) * s); c.fill(); }
      for (i = 0; i < 22; i++) { var by = h - ((t * (18 + i % 5 * 6) + i * 67) % (h + 10)); c.globalAlpha = .75; c.fillStyle = i % 3 ? "#ff9c3a" : "#ffe08a"; ell(c, (i * 149 % 100) / 100 * w + Math.sin(t + i) * 10, by, 2.2, 2.2); c.fill(); } c.globalAlpha = 1;
    } },
    snow: { still: function (g, w, h, y, s) {
      g.fillStyle = grad(g, 0, y, "#2f5fa8", "#dff2ff"); g.fillRect(0, 0, w, h); var i;
      [["#7cf0c833", .1], ["#a8b8ff40", .18], ["#ffb0f02e", .27]].forEach(function (q, n) { g.fillStyle = q[0]; g.beginPath(); for (i = 0; i <= 20; i++) g.lineTo(w * i / 20, h * q[1] + Math.sin(i * .6 + n) * 12 * s); for (i = 20; i >= 0; i--) g.lineTo(w * i / 20, h * (q[1] + .15) + Math.sin(i * .6 + n + .8) * 12 * s); g.fill(); });
      [[.16, .46, 110], [.5, .6, 150], [.84, .5, 120]].forEach(function (q) { var x = w * q[0], t0 = y + 10 - h * q[1], W = q[2] * s, H = h * q[1]; g.fillStyle = "#7fa3d6"; g.beginPath(); g.moveTo(x - W, y + 10); g.lineTo(x, t0); g.lineTo(x + W, y + 10); g.fill(); g.fillStyle = "#6a8fc6"; g.beginPath(); g.moveTo(x, t0); g.lineTo(x + W, y + 10); g.lineTo(x + W * .1, y + 10); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x - W * .4, t0 + H * .4); g.lineTo(x, t0); g.lineTo(x + W * .4, t0 + H * .4); g.lineTo(x + W * .2, t0 + H * .31); g.lineTo(x + W * .04, t0 + H * .43); g.lineTo(x - W * .16, t0 + H * .31); g.fill(); });
      hill(g, w, h, y - 4 * s, 10 * s, 7, 1, "#cfe6fb"); for (i = 0; i < 9; i++) fir(g, w * [.03, .1, .17, .3, .62, .7, .84, .91, .98][i], y + 6 * s, (.7 + i * 37 % 5 * .09) * s, i % 2 ? "#3f7f8a" : "#33707e", true);
      /* ゆきの いえ */ var x = w * .43, b = y + 12 * s; g.fillStyle = "#f4fbff"; g.strokeStyle = "#9cc3e6"; g.lineWidth = 2; g.beginPath(); g.arc(x, b, 34 * s, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(x, b, 22 * s, Math.PI, 0); g.moveTo(x - 32 * s, b - 12 * s); g.lineTo(x + 32 * s, b - 12 * s); g.stroke(); g.fillStyle = "#4b6fa0"; g.beginPath(); g.arc(x, b, 12 * s, Math.PI, 0); g.fill();
      hill(g, w, h, y + 8, 6 * s, 8, 0, "#f3faff"); g.fillStyle = "#cfe3f5"; for (i = 0; i < 14; i++) { ell(g, (i * 61 % 100) / 100 * w, y + (h - y) * (.35 + (i * 37 % 60) / 100), 12 * s, 3 * s); g.fill(); }
    }, live: function (c, w, h, y, s, t) { c.fillStyle = "#fff"; for (var i = 0; i < 40; i++) { var yy = (t * (20 + i % 5 * 9) + i * 59) % (h + 10); c.globalAlpha = .9; var z = 1.8 + i % 4; ell(c, ((i * 149 % 100) / 100 * w + Math.sin(t * .8 + i) * 16 + w) % w, yy, z, z); c.fill(); } c.globalAlpha = 1; } }
  };
  function scene(c, w, h, t, d, ground, theme) {
    if (THEME[theme]) {
      var G = ground || h * .24, K = theme + w + "x" + h + "x" + d + "x" + G, B = cache[K], S = Math.min(w / 420, h / 230);
      if (!B) { var kk = Object.keys(cache); if (kk.length > 3) delete cache[kk[0]]; B = cache[K] = document.createElement("canvas"); B.width = Math.max(1, Math.round(w * d)); B.height = Math.max(1, Math.round(h * d)); var gg = B.getContext("2d"); gg.scale(d, d); gg.save(); THEME[theme].still(gg, w, h, h - G, S); gg.restore(); }
      c.drawImage(B, 0, 0, w, h); c.save(); THEME[theme].live(c, w, h, h - G, S, calm ? 1 : t); c.restore(); return;
    }
    var gh = ground || h * .24, key = w + "x" + h + "x" + d + "x" + gh, bg = cache[key];
    if (!bg) {
      var ks = Object.keys(cache); if (ks.length > 3) delete cache[ks[0]];
      bg = cache[key] = document.createElement("canvas"); bg.width = Math.max(1, Math.round(w * d)); bg.height = Math.max(1, Math.round(h * d));
      var g = bg.getContext("2d"); g.scale(d, d); var y = h - gh, i, s = Math.min(w / 420, h / 230);
      var sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#1d1658"); sky.addColorStop(.45, "#4b2f97"); sky.addColorStop(.78, "#b45cb6"); sky.addColorStop(1, "#ff9d8a"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      var mx = w * .5, my = h * .3, mr = 34 * s, glow = g.createRadialGradient(mx, my, mr * .6, mx, my, mr * 3.4); glow.addColorStop(0, "#fff2c066"); glow.addColorStop(1, "#fff2c000"); g.fillStyle = glow; g.fillRect(0, 0, w, h);
      g.fillStyle = "#fff0bd"; ell(g, mx, my, mr, mr); g.fill(); g.fillStyle = "#f4d98f"; ell(g, mx - mr * .35, my - mr * .1, mr * .2, mr * .2); g.fill(); ell(g, mx + mr * .3, my + mr * .35, mr * .14, mr * .14); g.fill();
      /* おしろ */
      g.fillStyle = "#3b2780"; var cx = w * .5, cb = y + 6, u = 9 * s; g.fillRect(cx - 7 * u, cb - 5 * u, 14 * u, 5 * u);
      [[-7, 8], [-2, 11], [4.5, 7.5]].forEach(function (q) { g.fillRect(cx + q[0] * u, cb - q[1] * u, 3.2 * u, q[1] * u); g.beginPath(); g.moveTo(cx + (q[0] - .5) * u, cb - q[1] * u); g.lineTo(cx + (q[0] + 1.6) * u, cb - (q[1] + 3.6) * u); g.lineTo(cx + (q[0] + 3.7) * u, cb - q[1] * u); g.fill(); });
      g.fillStyle = "#ffd86b"; [[-5.9, 6.4], [-.9, 9], [5.6, 6], [-3.6, 3], [2.4, 3]].forEach(function (q) { g.beginPath(); g.roundRect ? g.roundRect(cx + q[0] * u, cb - q[1] * u, u, u * 1.5, [u / 2, u / 2, 0, 0]) : g.rect(cx + q[0] * u, cb - q[1] * u, u, u * 1.5); g.fill(); });
      /* 山なみ・木 */
      g.fillStyle = "#33246f"; g.beginPath(); g.moveTo(0, h); for (i = 0; i <= 24; i++) g.lineTo(w * i / 24, y + 4 - (Math.sin(i * .9) + Math.sin(i * .37 + 1)) * 10 * s); g.lineTo(w, h); g.fill();
      for (i = 0; i < 14; i++) { var tx = i < 7 ? w * (i * .045 - .01) : w * (1.01 - (i - 7) * .045), th = (46 + (i * 37 % 30) - (i % 7) * 4) * s; g.fillStyle = i % 2 ? "#263f73" : "#2b3178"; for (var k = 0; k < 3; k++) { g.beginPath(); g.moveTo(tx - (17 - k * 4) * s, y + 10 - k * th * .27); g.lineTo(tx, y + 10 - th * (.55 + k * .25)); g.lineTo(tx + (17 - k * 4) * s, y + 10 - k * th * .27); g.fill(); } }
      g.fillStyle = grad(g, y, h, "#58b78a", "#256a78"); g.beginPath(); g.moveTo(0, h); g.lineTo(0, y + 6); g.quadraticCurveTo(w * .25, y - 8 * s, w * .5, y + 5); g.quadraticCurveTo(w * .75, y + 15 * s, w, y + 1); g.lineTo(w, h); g.fill();
      for (i = 0; i < 26; i++) { var fx = (i * 97 % 100) / 100 * w, fy = y + gh * (.25 + (i * 53 % 70) / 100); g.fillStyle = ["#ffd9f0", "#fff3a8", "#8fe0ad"][i % 3]; ell(g, fx, fy, 2.4 * s, 1.8 * s); g.fill(); }
    }
    c.drawImage(bg, 0, 0, w, h);
    for (var n = 0; n < 26; n++) { c.globalAlpha = .45 + .45 * Math.sin((calm ? 0 : t * 1.5) + n * 2.1); c.fillStyle = "#fff"; var sz = n % 5 ? 1.3 : 2.3; ell(c, (n * 149 % 1000) / 1000 * w, (n * 83 % 100) / 100 * h * .5, sz, sz); c.fill(); } c.globalAlpha = 1;
  }

  /* ===== モンスター。x,y＝足もと、s＝1で高さ約110 ===== */
  var LOOK = { grass: ["#a5ec76", "#3fae5c", "#26734a"], fire: ["#ffcf57", "#ff6b3d", "#b3362f"], water: ["#a4ecff", "#3f9cf5", "#235bb0"], boss: ["#d9a2ff", "#8a4fe0", "#4b2799"],
    thunder: ["#fff49a", "#ffc61f", "#c98200"], ice: ["#f2fdff", "#8edcf5", "#4a9cc7"], rock: ["#cfc3b5", "#94867b", "#5e534f"], wind: ["#ffffff", "#bfe6df", "#6fb5ab"], star: ["#fff0a0", "#ff9fc4", "#c9578c"], ghost: ["#ffffff", "#cdbcf7", "#8f78cf"], mush: ["#fff6e2", "#f0d3a8", "#a8784e"], sweet: ["#fff0a8", "#f7c84a", "#b87420"], robo: ["#dfe9f7", "#8fa6c9", "#4c6188"],
    bTree: ["#d79c62", "#96603a", "#5e3a24"], bOcto: ["#ffb0a0", "#f0566a", "#a92c4e"], bVolc: ["#a8604f", "#6b3141", "#421c30"], bSnow: ["#ffffff", "#c6e2f7", "#7fa8cf"] };
  /* 顔の場所 [目の高さ, 目の間, 目の大きさ, うでの場所]。書いていないものは標準 */
  var FACE = { boss: [-62, 25, 14, 66], mush: [-32, 13, 9, 36], ghost: [-60, 17, 11.5, 48], star: [-54, 15, 10, 0], ice: [-52, 19, 11.5, 52], wind: [-44, 20, 11.5, 60], sweet: [-40, 18, 11, 50], robo: [-60, 19, 11, 54], thunder: [-52, 18, 11, 0], rock: [-46, 20, 11.5, 56], bTree: [-40, 20, 12, 52], bOcto: [-60, 21, 13, 0], bVolc: [-46, 23, 13, 66], bSnow: [-84, 14, 8.5, 60] };
  function isBoss(t) { return t === "boss" || /^b[A-Z]/.test(t); }
  function pts(c, a) { a.forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](p[0], p[1]); }); }
  var SHAPE = {
    thunder: function (c) { for (var i = 0; i < 20; i++) { var a = i / 20 * TAU - Math.PI / 2, q = i % 2 ? 40 : 53; c.lineTo(Math.cos(a) * q, -51 + Math.sin(a) * q); } },
    ice: function (c) { pts(c, [[0, -110], [44, -82], [52, -28], [28, 0], [-28, 0], [-52, -28], [-44, -82]]); },
    rock: function (c) { pts(c, [[-30, -92], [10, -98], [44, -74], [56, -34], [46, 0], [-46, 0], [-58, -30], [-50, -66]]); },
    wind: function (c) { c.moveTo(-44, -4); c.bezierCurveTo(-74, -6, -72, -46, -46, -46); c.bezierCurveTo(-50, -84, -8, -98, 6, -76); c.bezierCurveTo(30, -94, 58, -72, 46, -46); c.bezierCurveTo(74, -44, 72, -4, 44, -4); },
    star: function (c) { for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 37 : 63; c.lineTo(Math.cos(a) * q, -53 + Math.sin(a) * q); } },
    ghost: function (c) { c.moveTo(-46, -2); c.lineTo(-46, -60); c.bezierCurveTo(-46, -118, 46, -118, 46, -60); c.lineTo(46, -2); c.quadraticCurveTo(35, -18, 23, -3); c.quadraticCurveTo(12, -18, 0, -2); c.quadraticCurveTo(-12, -18, -23, -3); c.quadraticCurveTo(-35, -18, -46, -2); },
    mush: function (c) { c.moveTo(-30, -60); c.quadraticCurveTo(-44, -4, -26, 0); c.lineTo(26, 0); c.quadraticCurveTo(44, -4, 30, -60); },
    sweet: function (c) { c.moveTo(-36, -84); c.quadraticCurveTo(-34, -92, -26, -92); c.lineTo(26, -92); c.quadraticCurveTo(34, -92, 36, -84); c.lineTo(53, -9); c.quadraticCurveTo(54, 0, 42, 0); c.lineTo(-42, 0); c.quadraticCurveTo(-54, 0, -53, -9); },
    robo: function (c) { c.moveTo(-34, -94); c.lineTo(34, -94); c.quadraticCurveTo(48, -94, 48, -80); c.lineTo(48, -14); c.quadraticCurveTo(48, 0, 34, 0); c.lineTo(-34, 0); c.quadraticCurveTo(-48, 0, -48, -14); c.lineTo(-48, -80); c.quadraticCurveTo(-48, -94, -34, -94); },
    bTree: function (c) { c.moveTo(-38, -80); c.quadraticCurveTo(-40, -30, -58, 0); c.lineTo(58, 0); c.quadraticCurveTo(40, -30, 38, -80); },
    bOcto: function (c) { c.moveTo(-46, -26); c.bezierCurveTo(-84, -136, 84, -136, 46, -26); c.quadraticCurveTo(0, -10, -46, -26); },
    bVolc: function (c) { c.moveTo(-34, -96); c.lineTo(34, -96); c.quadraticCurveTo(46, -40, 70, -8); c.quadraticCurveTo(70, 0, 60, 0); c.lineTo(-60, 0); c.quadraticCurveTo(-70, 0, -70, -8); c.quadraticCurveTo(-46, -40, -34, -96); },
    bSnow: function (c) { c.moveTo(0, -112); c.bezierCurveTo(34, -112, 44, -82, 30, -64); c.bezierCurveTo(72, -58, 76, 0, 40, 0); c.lineTo(-40, 0); c.bezierCurveTo(-76, 0, -72, -58, -30, -64); c.bezierCurveTo(-44, -82, -34, -112, 0, -112); }
  };
  function leaf9(c, x, y, rx, ry, n) { c.beginPath(); for (var i = 0; i <= n; i++) { var a = i / n * TAU, m = (i - .5) / n * TAU; if (!i) c.moveTo(x + rx, y); else c.quadraticCurveTo(x + Math.cos(m) * rx * 1.3, y + Math.sin(m) * ry * 1.3, x + Math.cos(a) * rx, y + Math.sin(a) * ry); } c.closePath(); }
  /* 体のうしろの かざり */
  var BACK = {
    thunder: function (c, b) { c.fillStyle = "#fff07a"; [-1, 1].forEach(function (q) { c.beginPath(); pts(c, [[q * 12, -90], [q * 30, -102], [q * 25, -106], [q * 45, -119], [q * 39, -105], [q * 47, -101], [q * 27, -80]]); c.closePath(); c.fill(); c.stroke(); }); },
    ghost: function (c, b) { c.fillStyle = "#cdbcf7"; c.beginPath(); c.moveTo(40, -20); c.quadraticCurveTo(66, -14 + b * 4, 62, -34); c.quadraticCurveTo(56, -26, 42, -36); c.fill(); c.stroke(); },
    robo: function (c, b) { c.beginPath(); c.moveTo(0, -92); c.lineTo(0, -110); c.stroke(); c.fillStyle = "#ff6b6b"; ell(c, 0, -115, 8, 8); c.fill(); c.stroke(); },
    ice: function (c) { c.fillStyle = "#c8f2ff"; [[-34, -.5], [34, .5]].forEach(function (q) { c.save(); c.translate(q[0], -84); c.rotate(q[1]); c.beginPath(); pts(c, [[-10, 4], [0, -28], [10, 4]]); c.closePath(); c.fill(); c.stroke(); c.restore(); }); },
    bOcto: function (c, b) { c.fillStyle = "#d8415b"; [-60, -38, -14, 14, 38, 60].forEach(function (q, i) { var up = i % 2 ? b * 4 : -b * 4; c.beginPath(); c.moveTo(q * .55 - 9, -34); c.quadraticCurveTo(q - 10, -6, q - 6 + (q < 0 ? -8 : 8), -2 + up * .3); c.quadraticCurveTo(q + (q < 0 ? -22 : 22), -14 + up, q + (q < 0 ? -10 : 10), -20 + up); c.quadraticCurveTo(q + 6, -16, q * .55 + 10, -34); c.closePath(); c.fill(); c.stroke(); }); },
    bVolc: function (c, b) { c.fillStyle = "#ff8a2b"; c.beginPath(); c.moveTo(-26, -92); c.quadraticCurveTo(-34, -114, -20, -122 + b * 3); c.quadraticCurveTo(-14, -112, -6, -112); c.quadraticCurveTo(-4, -124, 6, -132 - b * 2); c.quadraticCurveTo(10, -116, 18, -112); c.quadraticCurveTo(24, -114, 28, -120 + b * 2); c.quadraticCurveTo(34, -104, 26, -92); c.fill(); c.stroke(); c.fillStyle = "#ffe45c"; ell(c, 0, -98, 14, 12); c.fill(); },
    bSnow: function (c) { c.lineWidth = 9; [-1, 1].forEach(function (q) { c.beginPath(); c.moveTo(q * 40, -44); c.lineTo(q * 66, -66); c.moveTo(q * 58, -59); c.lineTo(q * 66, -50); c.strokeStyle = INK; c.stroke(); }); c.lineWidth = 4; c.strokeStyle = "#9a6238"; [-1, 1].forEach(function (q) { c.beginPath(); c.moveTo(q * 40, -44); c.lineTo(q * 66, -66); c.moveTo(q * 58, -59); c.lineTo(q * 66, -50); c.stroke(); }); c.strokeStyle = INK; c.lineWidth = 5; }
  };
  /* 体の中の もよう（はみ出さない） */
  var SKIN = {
    thunder: function (c) { c.fillStyle = "#fffbd0bb"; ell(c, 0, -14, 26, 20); c.fill(); },
    ice: function (c) { c.strokeStyle = "#ffffffcc"; c.lineWidth = 3; c.beginPath(); pts(c, [[-44, -82], [-18, -72], [0, -110], [18, -72], [44, -82]]); c.moveTo(-18, -72); c.lineTo(18, -72); c.moveTo(-52, -28); c.lineTo(-24, -20); c.lineTo(-28, 0); c.moveTo(52, -28); c.lineTo(24, -20); c.lineTo(28, 0); c.stroke(); },
    rock: function (c) { c.strokeStyle = "#5e534f"; c.lineWidth = 3; c.beginPath(); pts(c, [[34, -90], [26, -76], [36, -66]]); c.moveTo(-54, -20); c.lineTo(-38, -16); c.lineTo(-32, -2); c.stroke(); c.fillStyle = "#7cc46a"; ell(c, -20, -96, 34, 13, .1); c.fill(); ell(c, -40, -84, 9, 14); c.fill(); },
    wind: function (c) { c.strokeStyle = "#6fb5ab"; c.lineWidth = 3.5; c.beginPath(); for (var i = 0; i < 22; i++) { var a = i * .4; c.lineTo(4 + Math.cos(a) * (12 - i * .5), -76 + Math.sin(a) * (9 - i * .4)); } c.stroke(); },
    star: function (c) { c.fillStyle = "#ffffff88"; [[0, -100], [48, -66], [-48, -66], [31, -10], [-31, -10]].forEach(function (p) { ell(c, p[0], p[1], 5, 5); c.fill(); }); },
    sweet: function (c, b) { c.fillStyle = "#8a4a1c"; c.beginPath(); c.moveTo(-60, -100); c.lineTo(60, -100); c.lineTo(44, -70); c.quadraticCurveTo(36, -52, 28, -70); c.quadraticCurveTo(18, -78, 10, -66); c.quadraticCurveTo(2, -56, -6, -70); c.quadraticCurveTo(-16, -78, -24, -62); c.quadraticCurveTo(-34, -48, -42, -70); c.fill(); c.fillStyle = "#ffffff55"; ell(c, -14, -84, 12, 4); c.fill(); },
    robo: function (c) { c.fillStyle = "#2e3f63"; c.beginPath(); c.rect(-38, -82, 76, 46); c.fill(); c.fillStyle = "#ffd23d"; ell(c, -22, -17, 6, 6); c.fill(); c.fillStyle = "#ff6b6b"; ell(c, 0, -17, 6, 6); c.fill(); c.fillStyle = "#7be495"; ell(c, 22, -17, 6, 6); c.fill(); },
    bTree: function (c) { c.strokeStyle = "#5e3a24"; c.lineWidth = 3; [[-30, -12], [32, -14], [-28, -60], [30, -58]].forEach(function (p) { c.beginPath(); c.moveTo(p[0], p[1] - 8); c.lineTo(p[0] + 3, p[1] + 8); c.stroke(); }); },
    bOcto: function (c) { c.fillStyle = "#ffd9d0aa"; [[-34, -92, 8], [-18, -104, 5], [40, -78, 7]].forEach(function (p) { ell(c, p[0], p[1], p[2], p[2] * .8); c.fill(); }); },
    bVolc: function (c, b) { c.fillStyle = "#ff8a2b"; c.beginPath(); c.moveTo(-50, -104); c.lineTo(50, -104); c.lineTo(42, -80); c.quadraticCurveTo(36, -62, 28, -80); c.quadraticCurveTo(20, -86, 12, -72); c.quadraticCurveTo(2, -62, -6, -80); c.quadraticCurveTo(-16, -88, -22, -72); c.quadraticCurveTo(-34, -56, -42, -80); c.fill(); c.strokeStyle = "#ffb03a"; c.lineWidth = 4; c.beginPath(); pts(c, [[-58, -4], [-46, -16], [-38, -8]]); c.moveTo(58, -4); c.lineTo(46, -18); c.lineTo(38, -8); c.stroke(); },
    bSnow: function (c) { c.fillStyle = INK; [-34, -16].forEach(function (y) { ell(c, 0, y, 4.5, 4.5); c.fill(); }); }
  };
  /* 体のまえの かざり（ぼうし など） */
  var FRONT = {
    mush: function (c) { c.beginPath(); c.moveTo(-60, -56); c.bezierCurveTo(-64, -124, 64, -124, 60, -56); c.quadraticCurveTo(0, -40, -60, -56); c.closePath(); c.fillStyle = grad(c, -110, -50, "#ff8a7a", "#e23f4e"); c.fill(); c.stroke(); c.fillStyle = "#fff"; [[-32, -76, 10, 9], [2, -90, 12, 9], [36, -72, 9, 8], [6, -64, 6, 5]].forEach(function (p) { ell(c, p[0], p[1], p[2], p[3]); c.fill(); }); },
    sweet: function (c) { c.fillStyle = "#fff"; ell(c, 0, -94, 20, 8); c.fill(); c.stroke(); c.fillStyle = "#f23f5c"; ell(c, 0, -106, 9, 9); c.fill(); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(1, -114); c.quadraticCurveTo(4, -122, 12, -124); c.stroke(); },
    star: function (c) { c.lineWidth = 4; c.strokeStyle = INK; },
    bTree: function (c, b) { leaf9(c, 0, -94, 58, 27, 11); c.fillStyle = grad(c, -126, -62, "#a2ea72", "#3aa353"); c.fill(); c.stroke(); c.fillStyle = "#ff5f5f"; [[-38, -92], [34, -84], [4, -106]].forEach(function (p) { ell(c, p[0], p[1], 8, 8); c.fill(); c.lineWidth = 3; c.stroke(); }); },
    bOcto: function (c) { c.fillStyle = "#2f4fa8"; c.beginPath(); c.moveTo(-34, -100); c.quadraticCurveTo(-40, -124, 0, -126); c.quadraticCurveTo(40, -124, 34, -100); c.quadraticCurveTo(0, -90, -34, -100); c.fill(); c.stroke(); star(c, 0, -110, 9, 0, "#ffe45c"); },
    bVolc: function (c) { c.lineWidth = 6; c.beginPath(); c.moveTo(-38, -68); c.lineTo(-14, -60); c.moveTo(38, -68); c.lineTo(14, -60); c.stroke(); },
    bSnow: function (c) { c.fillStyle = "#e8584f"; c.beginPath(); c.moveTo(-32, -68); c.quadraticCurveTo(0, -54, 32, -68); c.lineTo(35, -56); c.quadraticCurveTo(0, -42, -35, -56); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.rect(14, -54, 14, 24); c.fill(); c.stroke(); c.fillStyle = "#4a90d9"; c.beginPath(); pts(c, [[-26, -104], [-20, -130], [20, -130], [26, -104]]); c.closePath(); c.fill(); c.stroke(); c.fillStyle = "#ff9a3c"; c.lineWidth = 3; c.beginPath(); pts(c, [[-3, -82], [24, -76], [-3, -73]]); c.closePath(); c.fill(); c.stroke(); }
  };
  function bodyPath(c, type, w) {
    c.beginPath(); if (SHAPE[type]) { SHAPE[type](c); c.closePath(); return; }
    if (type === "fire") { c.moveTo(0, -112); c.bezierCurveTo(8, -88, 22, -92, 26, -104); c.bezierCurveTo(34, -84, 52, -66, 52, -38); c.bezierCurveTo(52, -10, 32, 0, 0, 0); c.bezierCurveTo(-32, 0, -52, -10, -52, -38); c.bezierCurveTo(-52, -62, -40, -74, -36, -92); c.bezierCurveTo(-26, -82, -12, -90, 0, -112); }
    else if (type === "water") { c.moveTo(4, -114); c.bezierCurveTo(14, -86, 50, -70, 50, -38); c.bezierCurveTo(50, -10, 30, 0, 0, 0); c.bezierCurveTo(-30, 0, -50, -10, -50, -38); c.bezierCurveTo(-50, -70, -14, -84, 4, -114); }
    else if (type === "boss") { c.moveTo(0, -100); c.bezierCurveTo(44, -100, 66, -70, 66, -40); c.bezierCurveTo(66, -10, 44, 0, 0, 0); c.bezierCurveTo(-44, 0, -66, -10, -66, -40); c.bezierCurveTo(-66, -70, -44, -100, 0, -100); }
    else { for (var i = 0; i < 9; i++) { var a = Math.PI * (1 + i / 8); c[i ? "lineTo" : "moveTo"](Math.cos(a) * 48, -42 + Math.sin(a) * 44); var b = Math.PI * (1 + (i + .5) / 8); if (i < 8) c.quadraticCurveTo(Math.cos(b) * 64, -42 + Math.sin(b) * 60, Math.cos(Math.PI * (1 + (i + 1) / 8)) * 48, -42 + Math.sin(Math.PI * (1 + (i + 1) / 8)) * 44); } c.bezierCurveTo(56, -12, 34, 0, 0, 0); c.bezierCurveTo(-34, 0, -56, -12, -48, -42); }
    c.closePath();
  }
  function mon(c, type, x, y, s, t, o) {
    o = o || {}; var L = LOOK[type] || LOOK.grass, mood = o.mood || "", F = FACE[type] || [-46, 19, 11.5, 52], big = isBoss(type), b = calm ? 0 : Math.sin(t * 3 + (o.seed || 0)), sq = 1 + b * .025, i;
    c.save(); c.translate(x, y); c.scale(s, s);
    if (!o.noShadow) { c.fillStyle = "#1a124055"; ell(c, 0, 2, big ? 62 : 46, 8); c.fill(); }
    c.translate(0, -3); if (o.rot) { c.translate(0, -48); c.rotate(o.rot); c.translate(0, 48); }
    c.scale((o.sx || 1) / sq, (o.sy || 1) * sq); c.lineJoin = c.lineCap = "round"; c.lineWidth = 5; c.strokeStyle = INK;
    /* 足・うで・かざり（体のうしろ） */
    c.fillStyle = L[2]; if (type !== "ghost" && type !== "star" && type !== "bOcto") [-22, 22].forEach(function (q) { ell(c, q, -1, 14, 7); c.fill(); c.stroke(); });
    if (type === "boss") {
      c.fillStyle = "#ffe08a"; [-1, 1].forEach(function (q) { c.beginPath(); c.moveTo(q * 30, -88); c.quadraticCurveTo(q * 62, -98, q * 58, -126); c.quadraticCurveTo(q * 40, -112, q * 14, -98); c.closePath(); c.fill(); c.stroke(); });
    }
    if (BACK[type]) { c.save(); BACK[type](c, b); c.restore(); }
    if (type === "grass") {
      c.beginPath(); c.moveTo(0, -84); c.quadraticCurveTo(-2, -100, 4, -112); c.stroke(); c.fillStyle = "#7fe06a";
      [[-1, -.5], [1, .4]].forEach(function (q) { c.save(); c.translate(3, -110); c.rotate(q[1] + b * .08); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(q[0] * 14, -20, q[0] * 34, -8); c.quadraticCurveTo(q[0] * 18, 10, 0, 0); c.fill(); c.stroke(); c.restore(); });
    }
    if (F[3] && type !== "bSnow") [-1, 1].forEach(function (q) { var up = mood === "hit" ? -26 : 6 + b * 4; c.fillStyle = L[1]; ell(c, q * F[3], -36 + up * .5, 9, 14, q * (mood === "hit" ? .9 : -.5)); c.fill(); c.stroke(); });
    /* 体 */
    bodyPath(c, type); c.fillStyle = grad(c, -108, 0, L[0], L[1]); c.fill(); c.stroke();
    c.save(); bodyPath(c, type); c.clip(); c.fillStyle = "#ffffff40"; ell(c, -20, -74, 26, 13, -.6); c.fill();
    if (SKIN[type]) SKIN[type](c, b);
    if (type === "fire") { c.fillStyle = "#fff0a0cc"; c.beginPath(); c.moveTo(0, -66); c.quadraticCurveTo(34, -40, 26, 4); c.lineTo(-26, 4); c.quadraticCurveTo(-34, -40, 0, -66); c.fill(); }
    if (type === "boss") { c.fillStyle = "#f3dcff"; ell(c, 0, -2, 38, 30); c.fill(); c.fillStyle = "#6f3ac4"; [[-46, -66], [48, -60], [-54, -30], [54, -26]].forEach(function (q) { ell(c, q[0], q[1], 7, 5); c.fill(); }); }
    if (type === "water") { c.strokeStyle = "#ffffff88"; c.lineWidth = 3; for (i = 0; i < 3; i++) { c.beginPath(); c.arc(-34 + i * 34, -4, 13, Math.PI, 0); c.stroke(); } }
    c.restore();
    if (FRONT[type]) { c.save(); FRONT[type](c, b); c.restore(); }
    /* 顔 */
    c.strokeStyle = type === "robo" ? "#bfe9ff" : INK; c.lineWidth = 4.5; var ey = F[0], ex = F[1], er = F[2];
    [-1, 1].forEach(function (q) {
      if (mood === "hit") { c.beginPath(); c.moveTo(q * (ex + 9), ey - 8); c.lineTo(q * (ex - 7), ey); c.lineTo(q * (ex + 9), ey + 8); c.stroke(); return; }
      if (mood === "dizzy") { c.lineWidth = 3; c.fillStyle = "#fff"; ell(c, q * ex, ey, er, er * 1.1); c.fill(); c.stroke(); c.beginPath(); for (i = 0; i < 26; i++) c.lineTo(q * ex + Math.cos(i * .5 + t * 5) * i * .34, ey + Math.sin(i * .5 + t * 5) * i * .34); c.stroke(); return; }
      if (mood === "happy") { c.beginPath(); c.arc(q * ex, ey + 4, 9, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); return; }
      var blink = !calm && (t * .7 + (o.seed || 0)) % 3 < .1 ? .12 : 1; c.fillStyle = "#fff"; ell(c, q * ex, ey, er, er * 1.2 * blink); c.fill(); c.lineWidth = 3; c.stroke();
      if (blink === 1) { c.fillStyle = INK; ell(c, q * ex + (o.look || 0) * 3, ey + 2, er * .58, er * .76); c.fill(); c.fillStyle = "#fff"; ell(c, q * ex + 2 + (o.look || 0) * 3, ey - 3, er * .24, er * .24); c.fill(); }
    });
    c.fillStyle = "#ff8fae99"; [-1, 1].forEach(function (q) { ell(c, q * (ex + 15), ey + 17, 8, 5); c.fill(); });
    c.lineWidth = 4; c.beginPath();
    if (mood === "hit" || mood === "dizzy") { ell(c, 0, ey + 23, 7, 8); c.fillStyle = "#7c2f5b"; c.fill(); c.stroke(); }
    else { c.arc(0, ey + 14, type === "boss" ? 15 : 9, .15, Math.PI - .15); if (type === "boss") { c.closePath(); c.fillStyle = "#7c2f5b"; c.fill(); c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.moveTo(-12, ey + 17); c.lineTo(-4, ey + 17); c.lineTo(-8, ey + 25); c.moveTo(12, ey + 17); c.lineTo(4, ey + 17); c.lineTo(8, ey + 25); c.fill(); } else c.stroke(); }
    if (o.flash > 0) { c.globalAlpha = Math.min(.85, o.flash); bodyPath(c, type); c.fillStyle = "#fff"; c.fill(); }
    c.restore();
  }
  /* 1枚だけ描いた絵（てき・ずかん用。毎こま描かない） */
  function sprite(type, size, mood, wiz) {
    var cv = document.createElement("canvas"), d = 2; cv.width = cv.height = size * d; cv.style.width = cv.style.height = size + "px"; var c = cv.getContext("2d"); c.scale(d, d); var s = size / (isBoss(type) ? 158 : 142);
    if (wiz != null) wizard(c, size * .45, size * .95, size / 168, .5, 0, wiz); else { mon(c, type, size / 2, size - 9 * s, s, .5, { mood: mood }); if (mood === "shadow") { c.globalCompositeOperation = "source-in"; c.fillStyle = "#7567bd"; c.fillRect(0, 0, size, size); } }
    return cv;
  }

  /* ===== まほうつかい（子ども）。x,y＝足もと、s＝1で高さ約140、cast 0〜1 ===== */
  var ROBE = [["#5aa5ff", "#3450c9"], ["#ff8fc2", "#c93d92"]];
  function wizard(c, x, y, s, t, cast, who) {
    var R = ROBE[who || 0], b = calm ? 0 : Math.sin(t * 2.6) * 2, arm = cast || 0;
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = c.lineCap = "round"; c.strokeStyle = INK; c.lineWidth = 4.5;
    c.fillStyle = "#1a124055"; ell(c, 0, 1, 36, 7); c.fill();
    c.fillStyle = "#6b4030"; [-12, 12].forEach(function (q) { ell(c, q, -4, 11, 6); c.fill(); c.stroke(); });
    c.translate(0, b);
    c.fillStyle = grad(c, -66, -6, R[0], R[1]); c.beginPath(); c.moveTo(-14, -64); c.quadraticCurveTo(-34, -30, -32, -8); c.quadraticCurveTo(0, 2, 32, -8); c.quadraticCurveTo(34, -30, 14, -64); c.closePath(); c.fill(); c.stroke();
    star(c, -14, -22, 6, .2, "#ffe47a"); star(c, 10, -14, 4.5, 0, "#ffe47a"); c.fillStyle = "#ffd23d"; c.fillRect(-23, -42, 46, 6);
    /* つえ */
    c.save(); c.translate(20, -48); c.rotate(.25 + arm * .75); c.strokeStyle = INK; c.lineWidth = 10; c.beginPath(); c.moveTo(12, 28); c.lineTo(12, -52); c.stroke(); c.strokeStyle = "#c98a4d"; c.lineWidth = 5; c.stroke();
    if (arm > 0) { var g = c.createRadialGradient(12, -60, 2, 12, -60, 40); g.addColorStop(0, "rgba(255,246,176," + arm + ")"); g.addColorStop(1, "rgba(255,246,176,0)"); c.fillStyle = g; ell(c, 12, -60, 40, 40); c.fill(); }
    star(c, 12, -60, 19, 0, INK); star(c, 12, -60, 14, 0, "#ffe04d");
    c.strokeStyle = INK; c.lineWidth = 4.5; c.fillStyle = R[0]; c.beginPath(); c.moveTo(-10, -4); c.quadraticCurveTo(2, -14, 14, -6); c.lineTo(14, 6); c.quadraticCurveTo(0, 8, -8, 8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = "#ffd9bd"; ell(c, 14, 0, 7, 7); c.fill(); c.stroke(); c.restore();
    c.fillStyle = R[0]; ell(c, -25, -44, 8, 15, .5); c.fill(); c.stroke();
    /* 顔・かみ・ぼうし */
    c.fillStyle = "#6b3f2c"; ell(c, 0, -82, 31, 28); c.fill(); c.stroke(); c.fillStyle = "#ffdfc6"; ell(c, 2, -78, 26, 23); c.fill();
    c.fillStyle = INK; [-8, 13].forEach(function (q) { ell(c, q, -80, 3.6, 5.4); c.fill(); }); c.fillStyle = "#fff"; [-7, 14].forEach(function (q) { ell(c, q, -82, 1.4, 1.8); c.fill(); });
    c.fillStyle = "#ff9fae"; [-15, 20].forEach(function (q) { ell(c, q, -71, 5, 3.4); c.fill(); });
    c.fillStyle = "#b03a56"; if (arm > .1) { ell(c, 3, -67, 6, 4 + arm * 4); c.fill(); } else { c.lineWidth = 3; c.beginPath(); c.arc(3, -73, 6, .3, Math.PI - .3); c.stroke(); }
    c.lineWidth = 4.5; c.fillStyle = grad(c, -146, -94, R[0], R[1]); c.beginPath(); c.moveTo(-28, -98); c.quadraticCurveTo(-16, -122, -20, -146); c.quadraticCurveTo(16, -134, 28, -98); c.closePath(); c.fill(); c.stroke();
    ell(c, 0, -97, 41, 9, -.04); c.fillStyle = R[1]; c.fill(); c.stroke(); star(c, 2, -112, 8, .1, "#ffe47a"); star(c, -20, -146, 8, t, "#ffe47a");
    c.restore();
  }

  /* ===== まほうの弾 ===== */
  function bolt(c, kind, x, y, r, t, ang) {
    c.save(); c.translate(x, y); var cols = { fire: ["#fff3a8", "#ff8a2b", "255,110,40"], water: ["#fff", "#45b4ff", "70,170,255"], thunder: ["#fff", "#ffe13d", "255,220,60"], star: ["#fff", "#ffd23d", "255,210,90"], tap: ["#fff", "#7cc7ff", "110,180,255"] }[kind] || ["#fff", "#ffd23d", "255,210,90"];
    var g = c.createRadialGradient(0, 0, r * .2, 0, 0, r * 2.2); g.addColorStop(0, "rgba(" + cols[2] + ",.75)"); g.addColorStop(1, "rgba(" + cols[2] + ",0)"); c.fillStyle = g; ell(c, 0, 0, r * 2.2, r * 2.2); c.fill(); c.rotate(ang || 0);
    if (kind === "fire" || kind === "water") { c.fillStyle = cols[1]; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.quadraticCurveTo(-r * 1.2, r * .8, -r * 2.6, Math.sin(t * 30) * r * .3); c.quadraticCurveTo(-r * 1.2, -r * .8, 0, -r); c.fill(); c.fillStyle = cols[0]; ell(c, r * .15, -r * .1, r * .5, r * .5); c.fill(); }
    else if (kind === "thunder") { c.beginPath(); [[-2.4, -.2], [-.6, -.8], [-.3, -.1], [1.4, -.7], [.3, .9], [0, .1], [-1.5, .7]].forEach(function (p) { c.lineTo(p[0] * r, p[1] * r); }); c.closePath(); c.lineWidth = 3; c.strokeStyle = "#a56a00"; c.fillStyle = cols[1]; c.fill(); c.stroke(); }
    else { star(c, 0, 0, r * 1.25, t * 12, cols[1]); star(c, 0, 0, r * .7, t * 12, cols[0]); }
    c.restore();
  }

  /* ===== 粒（120個を使い回す） ===== */
  function Parts() { this.a = []; for (var i = 0; i < 120; i++) this.a.push({ l: 0 }); this.n = 0; }
  Parts.prototype.add = function (x, y, vx, vy, l, r, col, kind, g) { var p = this.a[this.n = (this.n + 1) % this.a.length]; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.l = p.m = l; p.r = r; p.col = col; p.k = kind; p.g = g; p.a = Math.random() * 6; };
  Parts.prototype.burst = function (x, y, n, cols, pow) { if (calm) n = Math.ceil(n / 2); for (var i = 0; i < n; i++) { var a = i / n * TAU + Math.random() * .4, v = (pow || 190) * (.45 + Math.random() * .7); this.add(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, .45 + Math.random() * .4, 5 + Math.random() * 7, cols[i % cols.length], i % 3 ? "o" : "s", 260); } };
  Parts.prototype.confetti = function (w, n) { if (calm) n = Math.ceil(n / 3); var C = ["#ffd23d", "#ff7aa8", "#6fd6ff", "#8df08f", "#c79bff"]; for (var i = 0; i < n; i++) this.add(Math.random() * w, -10 - Math.random() * 160, (Math.random() - .5) * 60, 180 + Math.random() * 170, 2 + Math.random() * .9, 6 + Math.random() * 6, C[i % 5], i % 4 ? "r" : "s", 60); };
  Parts.prototype.step = function (dt) { var live = 0; this.a.forEach(function (p) { if (p.l <= 0) return; p.l -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += dt * 7; live++; }); return live; };
  Parts.prototype.draw = function (c) { this.a.forEach(function (p) { if (p.l <= 0) return; c.globalAlpha = Math.min(1, p.l / p.m * 2); if (p.k === "s") star(c, p.x, p.y, p.r * 1.2, p.a, p.col); else if (p.k === "r") { c.save(); c.translate(p.x, p.y); c.rotate(p.a * .5); c.scale(1, Math.cos(p.a)); c.fillStyle = p.col; c.fillRect(-p.r, -p.r * .6, p.r * 2, p.r * 1.2); c.restore(); } else { c.fillStyle = p.col; ell(c, p.x, p.y, p.r * p.l / p.m, p.r * p.l / p.m); c.fill(); } }); c.globalAlpha = 1; };
  Parts.prototype.clear = function () { this.a.forEach(function (p) { p.l = 0; }); };

  /* 画面いっぱいの紙ふぶき（終わったら止まる） */
  function party(cv) {
    var P = new Parts(), last = 0, id = 0;
    function f(ts) { var dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; var q = fit(cv); q.c.clearRect(0, 0, q.w, q.h); if (P.step(dt)) { P.draw(q.c); id = requestAnimationFrame(f); } else id = 0; }
    return { go: function () { cv.hidden = false; P.confetti(cv.clientWidth || innerWidth, 90); if (!id) { last = performance.now(); id = requestAnimationFrame(f); } }, stop: function () { P.clear(); cancelAnimationFrame(id); id = 0; cv.hidden = true; } };
  }
  function bubble(c, x, y, text, fs, k) {   /* 声の吹き出し */
    if (k <= 0) return; c.save(); c.translate(x, y); c.scale(k, k); c.font = "900 " + fs + "px 'Hiragino Maru Gothic ProN','Hiragino Sans','Yu Gothic UI',sans-serif"; var w = c.measureText(text).width + fs * 1.3, h = fs * 1.9; c.fillStyle = "#fff"; c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-w * .12, h * .42); c.lineTo(-w * .3, h * .95); c.lineTo(-w * .3, h * .3); c.closePath(); c.stroke(); ell(c, 0, 0, w / 2, h / 2); c.stroke(); c.fill(); c.beginPath(); c.moveTo(-w * .12, h * .36); c.lineTo(-w * .3, h * .95); c.lineTo(-w * .3, h * .3); c.closePath(); c.fill();
    c.fillStyle = "#e2432f"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 0, 2); c.restore();
  }
  window.HJ = { calm: calm, unlock: unlock, play: play, muteButton: muteButton, fit: fit, scene: scene, mon: mon, isBoss: isBoss, sprite: sprite, wizard: wizard, bolt: bolt, Parts: Parts, party: party, bubble: bubble, star: star };
})();
