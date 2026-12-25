/* モンスター あつめ：おんがく と こうかおん
 * 外部の音源は つかわず、WebAudio で その場で つくる（ファイルなし・通信なし）。
 * index.html の本体は いじらず、あとから関数を つつんで 場面ごとに 音を かえる。
 *  ・場面ごとの BGM：ホーム／さがす／なにかいる／バトル／とっくん／しんか・がったい／しずかな画面
 *  ・SE：クリック・召喚・たまご・登場（★で ちがう）・NEW!・レベルアップ・バトル・しんか・ごはん
 *  ・右下の ボタンで「おんがく＋こうかおん → こうかおんだけ → むおん」を くりかえす（保存）
 */
(function () {
  'use strict';
  const LSK = 'monsterCollect.audio';
  let mode = 0; // 0=ぜんぶ 1=こうかおんだけ 2=むおん
  try { const v = +localStorage.getItem(LSK); if (v >= 0 && v <= 2) mode = v; } catch (e) { /* 保存できなくても あそべる */ }
  let A = null;           // {c, bgm, se, nb}
  let playing = null;     // いま流れている BGM
  let eggBus = null;      // たまごの音（場面を出たら 消す）
  const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
  const PENT = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
  const rnd = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- 音の部品 ---------- */
  function build(c) {
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .2;
    const master = c.createGain(); master.gain.value = .85; comp.connect(master); master.connect(c.destination);
    const bgm = c.createGain(); bgm.gain.value = .5; bgm.connect(comp);
    const se = c.createGain(); se.gain.value = .9; se.connect(comp);
    const len = Math.floor(c.sampleRate), nb = c.createBuffer(1, len, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return { c, bgm, se, nb };
  }
  function env(g, t, att, dur, vol) {
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(att + .02, dur));
  }
  function osc(dest, type, f, t, dur, vol, o = {}) {
    const c = A.c, os = c.createOscillator(), g = c.createGain(); os.type = type; os.frequency.setValueAtTime(f, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || dur));
    if (o.det) os.detune.value = o.det;
    env(g, t, o.att || .006, dur, vol);
    let n = os; if (o.lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; os.connect(fl); n = fl; }
    n.connect(g); g.connect(dest); os.start(t); os.stop(t + dur + .08);
  }
  function noise(dest, t, dur, vol, o = {}) {
    const c = A.c, s = c.createBufferSource(); s.buffer = A.nb; s.loop = true;
    const f = c.createBiquadFilter(); f.type = o.type || 'highpass'; f.frequency.setValueAtTime(o.f || 6000, t); f.Q.value = o.q || .7;
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const g = c.createGain(); env(g, t, o.att || .002, dur, vol);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + dur + .08);
  }
  const kick = (d, t, v = .9, f = 140) => osc(d, 'sine', f, t, .22, v, { to: 42, slide: .12 });
  const snare = (d, t, v = .5) => { noise(d, t, .16, v, { type: 'bandpass', f: 1800, q: .8 }); osc(d, 'triangle', 200, t, .1, v * .5, { to: 120 }); };
  const hat = (d, t, v = .18) => noise(d, t, .05, v, { f: 8000 });
  const bell = (d, f, t, dur, v) => { osc(d, 'sine', f, t, dur, v); osc(d, 'sine', f * 2.756, t, dur * .4, v * .25); osc(d, 'triangle', f * 2, t, dur * .6, v * .2); };
  const pluck = (d, f, t, dur, v) => { osc(d, 'triangle', f, t, dur, v, { lp: 2600 }); osc(d, 'sine', f * 2, t, dur * .5, v * .3); };
  const pad = (d, f, t, dur, v) => { osc(d, 'sine', f, t, dur, v, { att: dur * .35 }); osc(d, 'triangle', f * 1.003, t, dur, v * .5, { att: dur * .35, lp: 1800 }); };
  const brass = (d, f, t, dur, v) => { osc(d, 'sawtooth', f, t, dur, v, { att: .06, lp: 1500 }); osc(d, 'sawtooth', f, t, dur, v * .6, { att: .06, lp: 1500, det: 9 }); };

  /* ---------- BGM（ステップ＝16分音符。bars 小節でループ） ---------- */
  const arpIdx = [0, 1, 2, 3, 2, 1, 2, 1];
  function melodyAt(mel, bar, s) { // "step:note:len" の列から、このステップで始まる音を さがす
    for (const ev of mel[bar] || []) if (ev[0] === s) return ev;
    return null;
  }
  const HOME = {
    bpm: 96, bars: 8, vol: 1,
    bar: [{ r: 48, ch: [60, 64, 67, 72] }, { r: 45, ch: [57, 60, 64, 69] }, { r: 41, ch: [57, 60, 65, 69] }, { r: 43, ch: [59, 62, 67, 71] },
      { r: 40, ch: [59, 64, 67, 71] }, { r: 45, ch: [57, 60, 64, 69] }, { r: 41, ch: [57, 60, 65, 69] }, { r: 43, ch: [59, 62, 67, 71] }],
    mel: [[[0, 76, 3], [4, 79, 2], [6, 76, 2], [8, 74, 4]], [[0, 72, 3], [4, 76, 2], [6, 74, 2], [8, 72, 4]], [[0, 77, 3], [4, 76, 2], [6, 72, 2], [8, 74, 4]],
      [[0, 74, 2], [2, 76, 2], [4, 79, 4], [10, 76, 2], [12, 74, 4]], [[0, 76, 3], [4, 79, 2], [6, 83, 2], [8, 81, 4]], [[0, 81, 3], [4, 79, 2], [6, 76, 2], [8, 72, 4]],
      [[0, 77, 2], [2, 79, 2], [4, 81, 4], [8, 79, 2], [10, 77, 2], [12, 76, 4]], [[0, 74, 3], [4, 79, 3], [8, 83, 2], [10, 81, 2], [12, 79, 4]]],
    step(d, i, t, spb) {
      const bar = i >> 4, s = i & 15, b = this.bar[bar];
      if (s % 2 === 0) pluck(d, mtof(b.ch[arpIdx[s >> 1] % 4]), t, spb * 3, .16);
      if (s === 0 || s === 8) osc(d, 'triangle', mtof(b.r), t, spb * 7, .42, { lp: 500 });
      if (s === 12) osc(d, 'triangle', mtof(b.r + 7), t, spb * 3, .2, { lp: 500 });
      if (s === 4 || s === 12) hat(d, t, .05);
      const e = melodyAt(this.mel, bar, s); if (e) bell(d, mtof(e[1]), t, spb * e[2] * 1.4, .22);
    }
  };
  const CALM = {
    bpm: 76, bars: 8, vol: .8,
    step(d, i, t, spb) {
      const bar = i >> 4, s = i & 15, b = HOME.bar[bar];
      if (s === 0) { b.ch.slice(0, 3).forEach(n => pad(d, mtof(n), t, spb * 16, .1)); pad(d, mtof(b.r), t, spb * 16, .16); }
      if (s === 0) bell(d, mtof(b.ch[3]), t, spb * 6, .12);
      if (s === 8) bell(d, mtof(b.ch[2] + 12), t, spb * 6, .09);
      if (s === 12 && bar % 2) bell(d, mtof(b.ch[1] + 12), t, spb * 4, .07);
    }
  };
  const SCAN = {
    bpm: 88, bars: 4, vol: .8,
    bar: [{ r: 38, ch: [62, 65, 69, 72] }, { r: 34, ch: [62, 65, 70, 74] }, { r: 41, ch: [60, 65, 69, 72] }, { r: 36, ch: [60, 64, 67, 72] }],
    step(d, i, t, spb) {
      const bar = i >> 4, s = i & 15, b = this.bar[bar];
      if (s === 0) { pad(d, mtof(b.r), t, spb * 16, .2); pad(d, mtof(b.ch[1]), t, spb * 16, .07); }
      if (s === 0 || s === 8) { osc(d, 'sine', 988, t, .5, .1); osc(d, 'sine', 988, t + spb * 3, .5, .04); }
      if (s === 2 || s === 6 || s === 10 || s === 13) pluck(d, mtof(b.ch[(s * 3) % 4] + 12), t, spb * 2, .09);
    }
  };
  function signTrack(danger) {
    return {
      bpm: danger ? 104 : 72, bars: 2, vol: danger ? 1 : .9,
      step(d, i, t, spb) {
        const s = i & 15;
        if (s === 0 || s === 8) osc(d, 'sine', 80, t, .3, danger ? .8 : .6, { to: 38, slide: .18 });
        if (s === 3 || s === 11) osc(d, 'sine', 70, t, .25, danger ? .6 : .4, { to: 36, slide: .15 });
        if (i === 0) { const ns = danger ? [52, 59, 60] : [57, 60, 64]; ns.forEach(n => pad(d, mtof(n), t, spb * 32, danger ? .16 : .12)); }
        if (danger && (s === 0 || s === 6 || s === 10)) osc(d, 'sawtooth', mtof(28), t, spb * 3, .22, { lp: 260 });
        if (s === 5 || s === 11) bell(d, mtof(rnd(danger ? [88, 89, 94, 100] : [93, 96, 100, 105])), t, spb * 6, danger ? .06 : .05);
      }
    };
  }
  function battleTrack(boss) {
    const tr = boss ? -2 : 0;
    const bars = [{ r: 45, ch: [69, 72, 76, 81] }, { r: 41, ch: [65, 69, 72, 77] }, { r: 48, ch: [67, 72, 76, 79] }, { r: 43, ch: [67, 71, 74, 79] },
      { r: 45, ch: [69, 72, 76, 81] }, { r: 41, ch: [65, 69, 72, 77] }, { r: 43, ch: [67, 71, 74, 79] }, { r: 40, ch: [68, 71, 76, 80] }];
    const mel = [[[0, 76, 3], [4, 72, 2], [6, 69, 2], [8, 72, 4]], [[0, 77, 3], [4, 72, 2], [6, 69, 2], [8, 77, 4]], [[0, 76, 3], [4, 79, 2], [6, 76, 2], [8, 72, 4]], [[0, 74, 3], [4, 79, 2], [6, 74, 2], [8, 71, 4]],
      [[0, 76, 2], [2, 79, 2], [4, 81, 4], [8, 79, 2], [10, 76, 2], [12, 72, 4]], [[0, 77, 2], [2, 81, 2], [4, 84, 4], [8, 81, 2], [10, 77, 2], [12, 72, 4]],
      [[0, 79, 2], [2, 83, 2], [4, 86, 4], [8, 83, 2], [10, 79, 2], [12, 74, 4]], [[0, 80, 3], [4, 83, 3], [8, 88, 2], [10, 83, 2], [12, 80, 4]]];
    const bo = [0, 0, 12, 0, 0, 12, 0, 7];
    return {
      bpm: boss ? 166 : 150, bars: 8, vol: 1,
      step(d, i, t, spb) {
        const bar = i >> 4, s = i & 15, b = bars[bar];
        if (s % 2 === 0) osc(d, 'sawtooth', mtof(b.r + tr + bo[s >> 1]), t, spb * 1.6, .26, { lp: 520 });
        if (s === 0 || s === 8 || (s === 14 && bar % 2) || (boss && s === 6)) kick(d, t, .85);
        if (s === 4 || s === 12) snare(d, t, .42);
        if (s % 2 === 0) hat(d, t, s % 4 === 2 ? .12 : .07);
        if (s % 4 === 1 || s % 4 === 3) pluck(d, mtof(b.ch[(s >> 1) % 4] + tr), t, spb * 1.5, .045);
        const e = melodyAt(mel, bar, s); if (e) { osc(d, 'square', mtof(e[1] + tr), t, spb * e[2] * 1.1, .13, { lp: 2600 }); osc(d, 'square', mtof(e[1] + tr), t, spb * e[2] * 1.1, .07, { lp: 2600, det: 8 }); }
      }
    };
  }
  const TRAIN = {
    bpm: 126, bars: 4, vol: .9,
    bar: [48, 41, 43, 48],
    mel: [[[0, 76, 1], [2, 79, 1], [4, 84, 2], [8, 79, 1], [10, 76, 1], [12, 72, 2]], [[0, 77, 1], [2, 81, 1], [4, 84, 2], [8, 81, 1], [10, 77, 1], [12, 72, 2]],
      [[0, 79, 1], [2, 83, 1], [4, 86, 2], [8, 83, 1], [10, 79, 1], [12, 74, 2]], [[0, 76, 1], [2, 79, 1], [4, 84, 2], [8, 88, 2], [12, 84, 3]]],
    step(d, i, t, spb) {
      const bar = i >> 4, s = i & 15, r = this.bar[bar];
      if (s % 4 === 0) kick(d, t, .7);
      if (s === 4 || s === 12) snare(d, t, .3);
      if (s % 4 === 2) hat(d, t, .1);
      if (s % 2 === 0) osc(d, 'triangle', mtof(r + ((s >> 1) % 2 ? 12 : 0)), t, spb * 1.6, .34, { lp: 700 });
      const e = melodyAt(this.mel, bar, s); if (e) osc(d, 'square', mtof(e[1]), t, spb * e[2] * .9, .12, { lp: 3000 });
    }
  };
  const MYSTIC = {
    bpm: 62, bars: 4, vol: .85,
    bar: [{ r: 52, ch: [64, 67, 71, 74] }, { r: 48, ch: [60, 64, 67, 71] }, { r: 45, ch: [57, 64, 67, 72] }, { r: 47, ch: [59, 64, 66, 71] }],
    step(d, i, t, spb) {
      const bar = i >> 4, s = i & 15, b = this.bar[bar];
      if (s === 0) { b.ch.forEach(n => pad(d, mtof(n), t, spb * 16, .08)); pad(d, mtof(b.r), t, spb * 16, .16); }
      if (s % 2 === 0) bell(d, mtof(b.ch[(s >> 1) % 4] + 12), t, spb * 5, .07);
      if (s === 7 || s === 15) bell(d, mtof(b.ch[3] + 24), t, spb * 4, .035);
    }
  };
  const TRACKS = { home: HOME, calm: CALM, scan: SCAN, sign: signTrack(false), danger: signTrack(true), battle: battleTrack(false), boss: battleTrack(true), train: TRAIN, mystic: MYSTIC };

  function pump(p) {
    const now = A.c.currentTime, spb = 60 / p.tr.bpm / 4;
    if (p.next < now - .1) p.next = now + .05; // 裏にいって おくれた分は とばす（音が かたまって出ない）
    while (p.next < now + .35) { p.tr.step(p.bus, p.step % (p.tr.bars * 16), p.next, spb); p.step++; p.next += spb; }
  }
  function stopTrack(fade) {
    if (!playing) return; const o = playing; playing = null; clearInterval(o.timer);
    try {
      const now = A.c.currentTime; o.bus.gain.cancelScheduledValues(now); o.bus.gain.setValueAtTime(Math.max(.0001, o.bus.gain.value), now); o.bus.gain.linearRampToValueAtTime(.0001, now + fade);
    } catch (e) { /* 止まっていても 気にしない */ }
    setTimeout(() => { try { o.bus.disconnect(); } catch (e) { /* ok */ } }, fade * 1000 + 700);
  }
  function startTrack(name) {
    if (!A || mode !== 0) return;
    if (playing && playing.name === name) return;
    stopTrack(.45);
    const tr = TRACKS[name]; if (!tr) return;
    const now = A.c.currentTime, bus = A.c.createGain();
    bus.gain.setValueAtTime(.0001, now); bus.gain.linearRampToValueAtTime(tr.vol || 1, now + .7); bus.connect(A.bgm);
    const p = { name, tr, bus, step: 0, next: now + .1, timer: null };
    p.timer = setInterval(() => { try { if (!measuring) pump(p); } catch (e) { /* 音で ゲームを とめない */ } }, 90); playing = p; pump(p);
  }

  /* ---------- 効果音 ---------- */
  const T = () => A.c.currentTime + .012;
  function sparkle(d, t, n, base = 84, span = 18, gap = .06) { for (let k = 0; k < n; k++) bell(d, mtof(base + Math.floor(Math.random() * span)), t + k * gap + Math.random() * .03, .35, .08); }
  const SE = {
    click() { const t = T(); osc(A.se, 'sine', 640, t, .07, .42, { to: 900 }); },
    nav() { const t = T(); osc(A.se, 'sine', 520, t, .09, .26); osc(A.se, 'sine', 780, t + .06, .12, .24); },
    back() { const t = T(); osc(A.se, 'sine', 780, t, .09, .24); osc(A.se, 'sine', 520, t + .06, .12, .22); },
    ok() { const t = T(); [523, 659, 784].forEach((f, k) => osc(A.se, 'triangle', f, t + k * .05, .16, .22)); },
    pop() { const t = T(); osc(A.se, 'sine', 300, t, .12, .32, { to: 520 }); },
    cmd() { const t = T(); osc(A.se, 'square', 440, t, .08, .2, { to: 660, lp: 2000 }); },
    deny() { const t = T(); osc(A.se, 'sine', 240, t, .12, .2); osc(A.se, 'sine', 190, t + .1, .16, .2); },
    tap(n) { const t = T(), k = Math.min(n, 30); pluck(A.se, mtof(PENT[k % 11] + (k > 10 ? 12 : 0)), t, .22, .34); noise(A.se, t, .03, .1, { f: 4000 }); },
    petTap(f) { const t = T(); bell(A.se, f * 1.5, t, .4, .26); osc(A.se, 'sine', f, t, .12, .2, { to: f * 1.3 }); },
    summon() { const t = T(); noise(A.se, t, .55, .22, { type: 'bandpass', f: 400, to: 4200, q: 1.2, att: .05 }); osc(A.se, 'sine', 330, t, .55, .22, { to: 1320 }); sparkle(A.se, t + .15, 6, 88, 12, .06); },
    alert(strong) {
      const t = T();
      if (strong) { brass(A.se, 110, t, .7, .22); brass(A.se, 117, t, .7, .16); osc(A.se, 'sawtooth', 500, t + .05, .6, .1, { to: 900, lp: 1400 }); kick(A.se, t, .8, 100); }
      else { [880, 1175, 1568].forEach((f, k) => bell(A.se, f, t + k * .1, .5, .3)); osc(A.se, 'sine', 110, t, .5, .3, { to: 80 }); noise(A.se, t, .4, .08, { type: 'bandpass', f: 2000, to: 7000, att: .15 }); }
    },
    eggTick(v) { const t = T(); noise(A.se, t, .03, .2 * v, { type: 'bandpass', f: 1500, q: 2 }); osc(A.se, 'sine', 900, t, .05, .2 * v, { to: 500 }); },
    crack() { const t = T(); noise(A.se, t, .25, .45, { f: 3000 }); [1400, 2100, 2800].forEach((f, k) => osc(A.se, 'triangle', f, t + k * .03, .08, .1, { to: f * .6 })); },
    burst() { const t = T(); noise(A.se, t, .9, .3, { type: 'bandpass', f: 6000, to: 800, q: .6 }); kick(A.se, t, .9, 120); [72, 76, 79, 84].forEach((n, k) => bell(A.se, mtof(n), t + k * .04, 1, .12)); sparkle(A.se, t + .1, 8, 84, 14, .05); },
    kira() { const t = T(); noise(A.se, t, .9, .16, { type: 'bandpass', f: 3000, to: 9000, q: 1.2, att: .4 }); [84, 88, 91, 96, 100, 103].forEach((n, k) => bell(A.se, mtof(n), t + k * .08, .9, .16)); sparkle(A.se, t + .5, 10, 90, 14, .06); },
    levelUp() { const t = T(); [72, 76, 79, 84, 88].forEach((n, k) => bell(A.se, mtof(n), t + k * .07, .6, .22)); sparkle(A.se, t + .3, 5, 88, 10, .05); },
    gauge(n) { const t = T(); for (let k = 0; k < n; k++) osc(A.se, 'sine', 600 + k * 70, t + k * .07, .06, .16); },
    eat() { const t = T(); [0, .1, .2].forEach(d => { osc(A.se, 'square', 150, t + d, .06, .16, { to: 100, lp: 700 }); noise(A.se, t + d, .04, .07, { type: 'bandpass', f: 900 }); }); bell(A.se, 880, t + .32, .35, .2); },
    dup() { const t = T(); osc(A.se, 'sine', 330, t, .16, .26, { to: 660 }); bell(A.se, 880, t + .12, .4, .22); },
    reveal(tier, isNew) {
      const t = T(), d = A.se;
      if (tier <= 1) { [72, 76, 79, 84].forEach((n, k) => bell(d, mtof(n), t + k * .09, .7, .3)); pad(d, mtof(60), t, 1, .12); }
      else if (tier === 2) {
        [72, 76, 79, 84, 88, 91].forEach((n, k) => bell(d, mtof(n), t + k * .08, .8, .3)); kick(d, t, .85, 110);
        [60, 64, 67].forEach(n => brass(d, mtof(n), t + .1, 1, .12)); noise(d, t, .8, .12, { f: 7000 });
      } else {
        for (let k = 0; k < 6; k++) kick(d, t + k * .09, .5 + k * .1, 90);
        [60, 64, 67, 72].forEach(n => brass(d, mtof(n), t + .55, 1.8, .16)); [48, 55].forEach(n => brass(d, mtof(n), t + .55, 1.8, .2));
        noise(d, t + .55, 1.6, .22, { f: 6000 }); [72, 76, 79, 84, 88, 91, 96].forEach((n, k) => bell(d, mtof(n), t + .6 + k * .07, 1.2, .26)); sparkle(d, t + 1, 10, 84, 16, .08);
      }
      if (isNew) {
        const u = t + (tier >= 3 ? 1.5 : .6);
        [[523, 0, .1], [523, .12, .1], [523, .24, .1], [784, .4, .75]].forEach(([f, o, l]) => { brass(d, f, u + o, l, .18); osc(d, 'triangle', f * 2, u + o, l, .08); });
        [60, 64, 67].forEach(n => brass(d, mtof(n), u + .4, .9, .1)); sparkle(d, u + .45, 12, 84, 16, .08);
      }
    },
    hit(strong, weak, foe) {
      const t = T(), k = foe ? .8 : 1;
      if (weak) { osc(A.se, 'sine', 120 * k, t, .14, .4, { to: 60 }); noise(A.se, t, .06, .1, { type: 'bandpass', f: 700 }); osc(A.se, 'triangle', 400, t + .08, .18, .12, { to: 220 }); return; }
      kick(A.se, t, .95, 190 * k); noise(A.se, t, .09, .32, { type: 'bandpass', f: 1300, q: .8 });
      if (strong) { noise(A.se, t, .4, .35, { f: 2500 }); osc(A.se, 'sawtooth', 90, t, .4, .3, { to: 40, lp: 500 }); bell(A.se, mtof(91), t + .08, .5, .22); bell(A.se, mtof(96), t + .16, .5, .18); }
    },
    miss() { const t = T(); noise(A.se, t, .28, .4, { type: 'bandpass', f: 3500, to: 600, q: 1.5, att: .04 }); osc(A.se, 'sine', 900, t, .2, .2, { to: 400 }); },
    guard() { const t = T(); osc(A.se, 'sine', 1200, t, .35, .26); osc(A.se, 'sine', 1800, t, .25, .16); osc(A.se, 'triangle', 300, t, .12, .3, { to: 150 }); noise(A.se, t, .05, .12, { f: 5000 }); },
    ko() { const t = T(); osc(A.se, 'triangle', 500, t, .5, .3, { to: 90 }); noise(A.se, t + .3, .25, .18, { type: 'bandpass', f: 900 }); },
    win() { const t = T(); [[60, 0], [64, .1], [67, .2], [72, .32]].forEach(([n, o]) => { brass(A.se, mtof(n), t + o, o === .32 ? 1 : .15, .17); bell(A.se, mtof(n + 12), t + o, .6, .22); }); sparkle(A.se, t + .4, 8, 84, 14, .07); kick(A.se, t + .32, .7, 100); },
    lose() { const t = T(); [69, 65, 62].forEach((n, k) => { osc(A.se, 'triangle', mtof(n), t + k * .22, .5, .2, { lp: 1500 }); bell(A.se, mtof(n + 12), t + k * .22, .5, .08); }); },
    capture() { SE.win(); const t = T() + .9; sparkle(A.se, t, 10, 86, 14, .06); osc(A.se, 'sine', 400, t, .3, .2, { to: 1200 }); },
    evoCharge(dur) {
      const t = T(); osc(A.se, 'sawtooth', 160, t, dur, .12, { to: 1400, slide: dur, lp: 2400, att: dur * .6 }); osc(A.se, 'sine', 320, t, dur, .2, { to: 2400, slide: dur, att: dur * .5 });
      noise(A.se, t, dur, .18, { type: 'bandpass', f: 600, to: 7000, q: .8, att: dur * .7 });
      for (let k = 0; k < 14; k++) { const o = dur * (1 - Math.pow(1 - k / 14, 1.6)); kick(A.se, t + o, .22 + k * .02, 80); }
    },
    evoBurst() {
      const t = T(); noise(A.se, t, 1.4, .34, { type: 'bandpass', f: 8000, to: 600, q: .5 }); for (let k = 0; k < 3; k++) kick(A.se, t + k * .06, .9, 100);
      [60, 64, 67, 72, 76].forEach(n => brass(A.se, mtof(n), t + .05, 1.8, .13)); [72, 76, 79, 84, 88, 91, 96].forEach((n, k) => bell(A.se, mtof(n), t + .1 + k * .06, 1.4, .26)); sparkle(A.se, t + .5, 14, 84, 18, .07);
    },
    fuseCharge() { const t = T(); noise(A.se, t, .9, .2, { type: 'bandpass', f: 500, to: 6000, q: 1, att: .5 }); osc(A.se, 'sine', 200, t, .9, .2, { to: 1500, att: .4 }); sparkle(A.se, t + .2, 8, 84, 12, .07); }
  };

  /* ---------- 本体との つなぎ ---------- */
  function trackFor(name) {
    const strong = typeof pend !== 'undefined' && pend && pend.strong, wild = typeof B !== 'undefined' && B && B.wild;
    const m = { home: 'home', scan: 'scan', sign: strong ? 'danger' : 'sign', egg: null, enc: null, battle: wild ? 'boss' : 'battle', train: 'train', evo: 'mystic', synth: 'mystic' };
    return name in m ? m[name] : 'calm';
  }
  let calmTimer = 0, evoT = [];
  function scene(name) {
    clearTimeout(calmTimer); if (name !== 'evo') { evoT.forEach(clearTimeout); evoT = []; }
    if (eggBus && name !== 'egg' && name !== 'enc' && A) { const o = eggBus; eggBus = null; try { const n = A.c.currentTime; o.gain.setValueAtTime(1, n); o.gain.linearRampToValueAtTime(0.0001, n + .6); } catch (e) { /* ok */ } setTimeout(() => { try { o.disconnect(); } catch (e) { /* ok */ } }, 1200); }
    if (!A) return;
    const tr = trackFor(name);
    if (tr) startTrack(tr); else stopTrack(name === 'egg' ? .25 : .35);
  }
  function eggSeq() {
    if (!A || mode === 2) return;
    const k = (typeof K === 'function') ? K() : 1, c = A.c, t0 = c.currentTime + .02;
    if (eggBus) { const o = eggBus; try { o.gain.setValueAtTime(0, c.currentTime); } catch (e) { /* ok */ } setTimeout(() => { try { o.disconnect(); } catch (e) { /* ok */ } }, 200); }
    eggBus = c.createGain(); eggBus.connect(A.se);
    const tick = (at, v) => { const tt = t0 + at * k; noise(eggBus, tt, .03, .2 * v, { type: 'bandpass', f: 1500, q: 2 }); osc(eggBus, 'sine', 900, tt, .05, .2 * v, { to: 500 }); };
    for (let x = .1; x < 1.1; x += .5) tick(x, .6);
    for (let x = 1.1; x < 2.2; x += .27) tick(x, .8);
    for (let x = 2.2; x < 2.88; x += .13) tick(x, 1);
    osc(eggBus, 'sine', 200, t0 + 1.1 * k, 1.8 * k, .16, { to: 1400, slide: 1.8 * k, att: 1.2 * k });
    noise(eggBus, t0 + 2.2 * k, .7 * k, .14, { type: 'bandpass', f: 800, to: 6000, q: 1, att: .5 * k });
    const tb = t0 + 2.86 * k;
    noise(eggBus, tb, .25, .45, { f: 3000 }); [1400, 2100, 2800].forEach((f, j) => osc(eggBus, 'triangle', f, tb + j * .03, .08, .1, { to: f * .6 }));
    const tx = t0 + 2.9 * k;
    noise(eggBus, tx, .9, .3, { type: 'bandpass', f: 6000, to: 800, q: .6 }); kick(eggBus, tx, .9, 120);
    [72, 76, 79, 84].forEach((n, j) => bell(eggBus, mtof(n), tx + j * .04, 1, .12));
  }

  function ensure() {
    if (A) { if (A.c.state !== 'running') A.c.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ok */ }
    A = build(new AC()); applyMode(); return true;
  }
  function applyMode() {
    if (!A) return;
    A.bgm.gain.value = mode === 0 ? .5 : 0; A.se.gain.value = mode < 2 ? .9 : 0;
    if (mode !== 0) stopTrack(.2);
  }
  const LOG = []; let measuring = false;
  function play(name, ...a) { if (!A || mode === 2 || measuring) return; LOG.push(name); if (LOG.length > 60) LOG.shift(); try { SE[name](...a); } catch (e) { /* 音で ゲームを とめない */ } }

  function wrap(name, fn) { const o = window[name]; if (typeof o !== 'function') return; window[name] = function () { const r = o.apply(this, arguments); try { fn.apply(this, arguments); } catch (e) { /* ok */ } return r; }; }
  function wrapBefore(name, fn) { const o = window[name]; if (typeof o !== 'function') return; window[name] = function () { try { fn.apply(this, arguments); } catch (e) { /* ok */ } return o.apply(this, arguments); }; }

  function install() {
    // 画面が かわるとき：BGM を ちがうものに
    wrap('go', name => { scene(name); if (name === 'egg') eggSeq(); if (name === 'battle') setTimeout(() => scene('battle'), 0); });
    // なにかいる！
    wrap('sign', (m, label, strong, kiraHit) => { scene('sign'); play('alert', !!strong); if (kiraHit) setTimeout(() => play('kira'), 250); });
    // 登場：★で ちがう音。NEWは さらに おおきく
    wrapBefore('reveal', (m, label, opt) => {
      opt = opt || {}; const isNew = opt.isNew !== undefined ? opt.isNew : (typeof lastNew !== 'undefined' ? lastNew : false);
      if (opt.dup) play('dup'); else play('reveal', (m && m.tier) || 1, !!isNew);
      if (opt.kira) setTimeout(() => play('kira'), 700);
      const wait = ((!opt.dup && m && m.tier >= 3) || isNew ? 4200 : 2600);
      setTimeout(() => { clearTimeout(calmTimer); calmTimer = setTimeout(() => { if (A && mode === 0 && typeof cur !== 'undefined' && cur === 'enc') startTrack('calm'); }, wait); }, 0); // go('enc') が タイマーを けすので、そのあとで セット
    });
    // レベルが あがった
    const ag = window.addGauge;
    if (typeof ag === 'function') window.addGauge = function (o, pct) {
      const r = ag.apply(this, arguments);
      try { if (r && r.ups) setTimeout(() => play('levelUp'), (typeof cur !== 'undefined' && cur === 'battle') ? 1300 : 250); } catch (e) { /* ok */ }
      return r;
    };
    // バトル
    const um = window.useMove;
    if (typeof um === 'function') window.useMove = function (att, def, mv) {
      const h = def && def.hp, r = um.apply(this, arguments);
      try {
        if (mv === 'guard') play('guard');
        else if (def.hp < h) { const strong = /こうかばつぐん/.test(r), weak = /いまひとつ/.test(r); play('hit', strong, weak, typeof B !== 'undefined' && B && att === B.foe); if (def.hp <= 0) setTimeout(() => play('ko'), 260); }
        else play('miss');
      } catch (e) { /* ok */ }
      return r;
    };
    const ec = window.endCheck;
    if (typeof ec === 'function') window.endCheck = function () {
      const was = typeof B !== 'undefined' && B && B.over, r = ec.apply(this, arguments);
      try { if (!was && B && B.over) { setTimeout(() => { if (B.captured) play('capture'); else if (B.won) play('win'); else play('lose'); }, 420); } } catch (e) { /* ok */ }
      return r;
    };
    // 本体の ブザー（ペットを触る／ごはん など）を おきかえ
    window.beep = f => play('petTap', f);
    window.tone = () => { /* 古い単音は つかわない */ };
    if (typeof sfx !== 'undefined') { sfx.pop = () => play('pop'); sfx.fanfare = () => { /* reveal 側で 鳴らす */ }; sfx.dup = () => { /* reveal 側で 鳴らす */ }; sfx.eat = () => play('eat'); }

    // クリック（キャプチャ段階：ボタン本来の処理より先に 鳴らす）
    let trainN = 0;
    document.addEventListener('pointerdown', e => {
      if (!ensure()) return;
      if (!playing && mode === 0 && typeof cur !== 'undefined' && trackFor(cur)) scene(cur);
      const z = e.target.closest && e.target.closest('#tapzone'); if (z) { play('tap', trainN++); return; }
    }, true);
    document.addEventListener('click', e => {
      ensure(); if (!A) return; const b = e.target.closest && e.target.closest('button, [data-go], .card, .opt'); if (!b || b.id === 'mca-mute') return;
      if (typeof B !== 'undefined' && B && B.busy && b.closest && b.closest('#bt-cmds')) return; // 技の さいちゅうは 鳴らさない
      const id = b.id || '';
      if (id === 'b-summon') play('summon');
      else if (id === 'b-fight' || id === 'bp-solo') play('cmd');
      else if (id === 'b-evo-yes') { const k = (typeof K === 'function') ? K() : 1; clearTimeout(calmTimer); stopTrack(.3); play('evoCharge', 2.2 * k); evoT.forEach(clearTimeout); evoT = [setTimeout(() => play('evoBurst'), 2200 * k), setTimeout(() => { if (typeof cur !== 'undefined' && cur === 'evo') startTrack('mystic'); }, 2200 * k + 3200)]; }
      else if (id === 'b-fuse') play('fuseCharge');
      else if (id === 'b-train') { trainN = 0; play('ok'); }
      else if (id === 'b-feed' || id === 'b-free') { if (id === 'b-free') play('click'); }
      else if (/^(b-evo-no|b-leave|bt-home|ring-back|tp-close|b-shot)$/.test(id)) play('back');
      else if (/^b-(box|zukan|scan|synth|battle)$/.test(id) || b.dataset.go) play('nav');
      else if (/^(bt-again|b-buddy|b-name|bt-evo|b-evo-ok|b-evo-now|b-catch)$/.test(id)) play('ok');
      else if (/^mv-|^bt-(tackle|skill|guard)/.test(id) || (b.closest && b.closest('#bt-cmds'))) play('cmd');
      else play('click');
    }, true);

    // ミュートボタン
    const btn = document.createElement('button'); btn.id = 'mca-mute'; btn.type = 'button';
    btn.style.cssText = 'position:fixed;right:10px;top:calc(60px + env(safe-area-inset-top,0px));z-index:2000;width:44px;height:44px;border-radius:50%;border:2px solid #fff;background:#ffffffd9;color:#13203a;font-size:22px;line-height:44px;padding:0;cursor:pointer;touch-action:manipulation';
    const ICON = ['🎵', '🔔', '🔇'], MSG = ['おんがく ＋ こうかおん', 'こうかおん だけ', 'おとなし'];
    const paint = () => { btn.textContent = ICON[mode]; btn.setAttribute('aria-label', MSG[mode]); };
    btn.addEventListener('click', () => {
      ensure(); mode = (mode + 1) % 3; try { localStorage.setItem(LSK, String(mode)); } catch (e) { /* ok */ }
      applyMode(); paint(); if (typeof toast === 'function') toast(MSG[mode], 1400);
      if (mode === 0 && typeof cur !== 'undefined') scene(cur); else if (mode === 1 && A) play('ok');
    });
    paint(); document.body.appendChild(btn);
    document.addEventListener('touchend', () => ensure(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!A) return; if (document.hidden) A.c.suspend(); else A.c.resume(); });
  }

  /* ---------- 音量の たしかめ（オフラインで 書き出して ピークと平均を はかる） ---------- */
  async function measure(kind, name, seconds) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sr = 22050;
    const c = new OC(1, Math.ceil(sr * seconds), sr), prev = A; A = build(c); measuring = true;
    try {
    if (kind === 'bgm') { const tr = TRACKS[name], spb = 60 / tr.bpm / 4, bus = c.createGain(); bus.gain.value = tr.vol || 1; bus.connect(A.bgm); for (let s = 0, t = 0; t < seconds; s++, t += spb) tr.step(bus, s % (tr.bars * 16), t, spb); }
    else { const a = Array.isArray(name) ? name : [name]; SE[a[0]](...a.slice(1)); }
    } catch (e) { A = prev; measuring = false; throw e; }
    let buf; try { buf = await c.startRendering(); } finally { A = prev; measuring = false; } const d = buf.getChannelData(0); let pk = 0, sq = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; sq += d[i] * d[i]; }
    return { peak: +pk.toFixed(3), rms: +Math.sqrt(sq / d.length).toFixed(3) };
  }

  window.MCA = { measure, log: LOG, now: () => (playing ? playing.name : null), tracks: Object.keys(TRACKS), get mode() { return mode; }, setMode(m) { mode = m; applyMode(); }, _scene: scene, _play: play, get ready() { return !!A; } };
  // おとの 聞きくらべページ用：本体との つなぎを つけない
  window.MCA.unlock = ensure; window.MCA.track = n => { if (ensure()) startTrack(n); }; window.MCA.stop = () => stopTrack(.3); window.MCA.se = (n, ...a) => { if (ensure()) play(n, ...a); }; window.MCA.egg = () => { if (ensure()) eggSeq(); };
  if (window.MCA_NOINSTALL) { mode = 0; return; }
  if (document.body) install(); else document.addEventListener('DOMContentLoaded', install);
})();
