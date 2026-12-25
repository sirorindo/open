// あとから足した 演出と あんない（extra.css と 1くみ）。audio.js の あとで 読む。
// 本体の 関数を 外から包むだけ。強さ・相性・かず・monsterCollect.v1 の形は 変えない。失敗しても 本体は うごく（try/catch）。
(() => {
  'use strict';
  const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  const id = x => document.getElementById(x), body = document.body;
  const el = html => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
  const guard = f => { try { return f(); } catch (e) { /* 演出で ゲームを とめない */ } };
  const snd = (n, ...a) => guard(() => window.MCA && MCA.ready && MCA._play(n, ...a));

  /* ---------- 絵（SVG） ---------- */
  let en = 0;
  const EGG = (c = '#ffb84a') => `<svg viewBox="0 0 100 124"><defs><radialGradient id="mxe" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#fff3dc"/><stop offset="1" stop-color="#d9bd92"/></radialGradient></defs><path d="M50 5C75 5 93 44 93 74c0 28-18 45-43 45S7 102 7 74C7 44 25 5 50 5z" fill="url(#mxe)" stroke="#7a4a22" stroke-width="4"/><circle cx="33" cy="54" r="10" fill="${c}"/><circle cx="67" cy="42" r="7" fill="${c}"/><circle cx="62" cy="84" r="12" fill="${c}"/><circle cx="28" cy="90" r="6" fill="${c}"/><ellipse cx="34" cy="27" rx="7" ry="11" fill="#fff" transform="rotate(24 34 27)"/></svg>`.replace(/mxe/g, 'mxe' + ++en);
  const tree = (x, y, s, c = '#2f9a4a', d = '#227a3a') => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="4" rx="62" ry="11" fill="#0002"/><path d="M-11 0l4-70h14l4 70z" fill="#8a5a32"/><circle cx="-32" cy="-86" r="38" fill="${d}"/><circle cx="34" cy="-84" r="36" fill="${d}"/><circle cx="0" cy="-116" r="46" fill="${c}"/><circle cx="-24" cy="-90" r="32" fill="${c}"/><circle cx="26" cy="-92" r="30" fill="${c}"/><circle cx="-14" cy="-132" r="13" fill="#fff" opacity=".18"/><circle cx="18" cy="-96" r="7" fill="#ff6b5a"/><circle cx="-26" cy="-82" r="7" fill="#ff6b5a"/></g>`;
  const flower = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0v18" stroke="#2c8a3c" stroke-width="4"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="0" cy="-8" r="6" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="5" fill="#ffd24a"/></g>`;
  const egglet = (x, y, c, s, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0-52c21 0 36 32 36 56S20 42 0 42-36 28-36 4-21-52 0-52z" fill="#fff6e2" stroke="#a9834f" stroke-width="3"/><circle cx="-12" cy="-10" r="8" fill="${c}"/><circle cx="14" cy="8" r="10" fill="${c}"/><circle cx="10" cy="-26" r="5" fill="${c}"/></g><path d="M${x - 46 * s} ${y + 46 * s}q8-30 14-2q6-34 16 0q8-28 16 0q8-32 16 0q8-24 14 2z" fill="#3a9f47"/>`;
  const FIELD = () => `<svg class="mcx-bg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="mxs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#58bdf5"/><stop offset=".5" stop-color="#d8f4ff"/></linearGradient><linearGradient id="mxg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8be073"/><stop offset="1" stop-color="#3fa94a"/></linearGradient></defs>
<rect width="1600" height="1000" fill="url(#mxs)"/><g transform="translate(1180 150)"><circle r="120" fill="#fff6b8" opacity=".35"/><circle r="86" fill="#fff0a0" opacity=".6"/><circle r="60" fill="#ffe04f"/></g>
<path d="M0 500L190 330l110 100 170-190 180 200 120-90 200 170H0z" fill="#9cc7ea"/><path d="M470 240l-64 72 34 16 26-22 30 26 40-18z" fill="#fff"/><path d="M760 520l240-170 130 90 190-170 280 230v60H760z" fill="#aed3ee"/><path d="M1320 270l-62 56 34 14 30-22 32 24 38-16z" fill="#fff"/>
<path d="M0 480q220-90 480-10t520-6 600-14v120H0z" fill="#a7e58c"/><path d="M0 520q300-56 640-4t960-10v494H0z" fill="url(#mxg)"/><path d="M0 700q400-90 800-20t800-30v350H0z" fill="#58bf55" opacity=".6"/><path d="M0 870q420-70 860-14t740-26v170H0z" fill="#379e45" opacity=".7"/>
<path d="M760 522q60 70-40 150t60 330h230q-120-180-90-300t-90-180z" fill="#f6e2a8" opacity=".85"/>
${tree(120, 610, 1.15)}${tree(330, 545, .6, '#4bb35a', '#37964a')}${tree(1490, 620, 1.2)}${tree(1270, 548, .62, '#4bb35a', '#37964a')}${tree(560, 528, .4, '#62bf66', '#48a653')}${tree(1080, 528, .42, '#62bf66', '#48a653')}
${egglet(420, 730, '#ff7aa8', .8, -12)}${egglet(1190, 760, '#5aa8ff', .85, 10)}${egglet(230, 900, '#b07cff', .9, 8)}
${[[300, 660, '#fff'], [520, 640, '#ff9ec4'], [640, 780, '#fff'], [1090, 660, '#ffd1e4'], [1380, 720, '#fff'], [1050, 880, '#ff9ec4'], [500, 890, '#fff'], [1430, 900, '#ffd1e4'], [90, 780, '#ff9ec4']].map(f => flower(...f, 1.1)).join('')}</svg>`;
  const ARENA = () => {
    const C = ['#ff8f8f', '#ffd24a', '#8fd4ff', '#b8f09a', '#e7b0ff', '#fff'], crowd = [];
    for (let r = 0; r < 4; r++) for (let k = 0; k < 32; k++) { const x = k * 52 + (r % 2) * 26, y = 318 + r * 44 + Math.pow((x - 800) / 800, 2) * -34; crowd.push(`<circle cx="${x}" cy="${y.toFixed(0)}" r="17" fill="${C[(k * 5 + r * 3) % 6]}" opacity=".78"/>`); }
    const flags = [100, 420, 1180, 1500].map((x, i) => `<path d="M${x} 296V150" stroke="#fff" stroke-width="8"/><path d="M${x} 152l92 26-92 30z" fill="${C[i]}"/>`).join('');
    return `<svg class="mcx-bg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="mxa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f7fe0"/><stop offset=".33" stop-color="#ffc58f"/></linearGradient><radialGradient id="mxd" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#ffdc94"/><stop offset="1" stop-color="#d98e4b"/></radialGradient></defs><rect width="1600" height="1000" fill="url(#mxa)"/><g fill="#fff" opacity=".7"><ellipse cx="300" cy="90" rx="110" ry="24"/><ellipse cx="1120" cy="70" rx="130" ry="26"/></g>${flags}<path d="M0 250q800 80 1600 0v320H0z" fill="#7a4a86"/>${crowd.join('')}<path d="M0 486q800 70 1600 0v70H0z" fill="#f3ead8"/><path d="M0 500q800 70 1600 0v14q-800 70-1600 0z" fill="#ff7a5a"/><path d="M0 540q800 70 1600 0v460H0z" fill="url(#mxd)"/><ellipse cx="800" cy="790" rx="700" ry="165" fill="none" stroke="#fff" stroke-width="12" opacity=".65"/><path d="M800 625v330" stroke="#fff" stroke-width="10" opacity=".5"/></svg>`;
  };
  const OBJ = {
    mug: '<svg viewBox="0 0 100 100"><path d="M70 36h12q13 0 13 17T80 72H68" fill="none" stroke="#2f7fd0" stroke-width="9"/><path d="M14 24h60v50q0 16-16 16H30q-16 0-16-16z" fill="#5fb2ff" stroke="#24568f" stroke-width="4"/><ellipse cx="44" cy="25" rx="30" ry="8" fill="#7a4a2a" stroke="#24568f" stroke-width="4"/><path d="M44 62l-11-11a7 7 0 0 1 11-8 7 7 0 0 1 11 8z" fill="#fff"/><path d="M34 12q-6-6 0-11M50 12q-6-6 0-11" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/></svg>',
    banana: '<svg viewBox="0 0 100 100"><path d="M24 10q4-5 9 0l3 12q8 38 56 50 5 4-1 9-26 14-52-4Q12 57 24 10z" fill="#ffd93b" stroke="#a06a10" stroke-width="4" stroke-linejoin="round"/><path d="M31 24q4 42 52 53" fill="none" stroke="#e0a91c" stroke-width="4"/><path d="M24 10q4-5 9 0l2 8-13 2z" fill="#7a5a1a"/></svg>',
    ball: '<svg viewBox="0 0 100 100"><circle cx="50" cy="52" r="42" fill="#fff" stroke="#333c55" stroke-width="4"/><path d="M50 34l17 12-6 20H39l-6-20z" fill="#333c55"/><path d="M50 34V12M67 46l22-8M61 66l14 20M39 66L25 86M33 46l-22-8" stroke="#333c55" stroke-width="4"/><path d="M38 12h24l-12 9zM92 40v22l-9-10zM8 40v22l9-10z" fill="#333c55"/></svg>'
  };
  const DEMO = [['banana', 'c18-1-taiyakki', '#ffc93b'], ['ball', 'c12-1-shatora', '#8fc7ff'], ['mug', 'akuma1-perorin', '#ff9ec4']];
  const CORNERS = '<svg id="mcx-find" viewBox="0 0 100 100"><path d="M4 26V12q0-8 8-8h14M74 4h14q8 0 8 8v14M96 74v14q0 8-8 8H74M26 96H12q-8 0-8-8V74" fill="none" stroke="#ffd24a" stroke-width="4" stroke-linecap="round"/></svg>';

  function outText(t, size, fill, w, h, line = '#13203a') { // ふちどり文字
    const a = `x="${w / 2}" y="${h * .76}" text-anchor="middle" font-size="${size}" font-weight="900" stroke-linejoin="round"`;
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><text ${a} fill="${line}" stroke="${line}" stroke-width="${size * .3}">${t}</text><text ${a} fill="#fff" stroke="#fff" stroke-width="${size * .16}">${t}</text><text ${a} fill="${fill}">${t}</text></svg>`;
  }
  function logo() {
    const COL = ['#ff5a5a', '#ff9d1f', '#ffc81f', '#4fc05a', '#3a9cf0', '#8e5bd0', '#e65aa7', '#ff7a2f'], one = (c, x, y, s, r, i) => `<g transform="translate(${x} ${y}) rotate(${r})"><g class="l" style="animation-delay:${-i * .22}s">${[['#13203a', '#13203a', .32], ['#fff', '#fff', .18], [COL[i], 'none', 0]].map(([f, st, w]) => `<text text-anchor="middle" font-size="${s}" font-weight="900" fill="${f}" stroke="${st}" stroke-width="${s * w}" stroke-linejoin="round">${c}</text>`).join('')}</g></g>`;
    return `<svg id="mcx-logo" viewBox="0 0 640 214" role="img" aria-label="モンスター あつめ">${[...'モンスター'].map((c, i) => one(c, 104 + i * 108, 104 + Math.abs(i - 2) * 7, 108, (i - 2) * 4, i)).join('')}${[...'あつめ'].map((c, i) => one(c, 232 + i * 88, 200, 80, (i - 1) * 4, i + 5)).join('')}</svg>`;
  }

  /* ---------- 光・数字・おいわい（粒は 64こを 使い回し） ---------- */
  const fx = el('<div id="mcx-fx" aria-hidden="true"></div>'), POOL = [], numPool = []; body.appendChild(fx);
  for (let i = 0; i < 64; i++) { const d = document.createElement('div'); d.className = 'mcx-bit'; fx.appendChild(d); POOL.push(d); }
  for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.className = 'mcx-num'; fx.appendChild(d); numPool.push(d); }
  let pi = 0, ni = 0, timers = [], ban = null;
  const at = (ms, f) => timers.push(setTimeout(() => guard(f), ms));
  function clearFx() {
    timers.forEach(clearTimeout); timers = [];
    if (ban) { ban.remove(); ban = null; }
    POOL.concat(numPool).forEach(d => { if (d.getAnimations) d.getAnimations().forEach(a => a.cancel()); });
  }
  const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; };
  function bit(x, y, o) {
    const d = POOL[pi++ % POOL.length]; if (d.getAnimations) d.getAnimations().forEach(a => a.cancel());
    const s = o.size || 14; d.textContent = o.ch || '';
    d.style.cssText = o.ch ? `font-size:${s}px;color:${o.color || '#ffd24a'}` : `width:${s}px;height:${s * (o.flat || 1)}px;background:${o.color};border-radius:${o.round ? '50%' : '3px'}`;
    const X = x - s / 2, Y = y - s / 2, r = o.rot || 0, k = o.fall || 0;
    d.animate([{ transform: `translate(${X}px,${Y}px) scale(.4)`, opacity: 1 }, { transform: `translate(${X + o.dx * .75}px,${Y + o.dy}px) rotate(${r * .5}deg) scale(1)`, opacity: 1, offset: k ? .35 : .6, easing: 'ease-in' }, { transform: `translate(${X + o.dx}px,${Y + o.dy + k}px) rotate(${r}deg) scale(${k ? 1 : .3})`, opacity: 0 }], { duration: o.dur || 600, delay: o.delay || 0, easing: 'ease-out' });
  }
  function burst(x, y, n, o = {}) { if (RM) n = Math.min(n, 5); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .4, r = (o.r || 80) * (.6 + Math.random() * .6); bit(x, y, { ch: o.ch, color: o.color || '#fff', size: (o.size || 16) * (.7 + Math.random() * .6), dx: Math.cos(a) * r, dy: Math.sin(a) * r, round: true, rot: 180, dur: o.dur || 520 }); } }
  function confetti(x, y, n, cols) {
    if (RM) n = Math.min(n, 8); const H = innerHeight, W = Math.min(innerWidth, 900);
    for (let i = 0; i < n; i++) bit(x, y, { color: cols[i % cols.length], size: 12 + Math.random() * 12, flat: i % 3 ? .6 : 1, round: i % 3 === 0, dx: (Math.random() - .5) * W, dy: -H * (.12 + Math.random() * .32), fall: H * (.4 + Math.random() * .4), rot: 300 + Math.random() * 700, dur: 1500 + Math.random() * 800, delay: Math.random() * 120 });
  }
  function num(x, y, text, size, fill, line) {
    const d = numPool[ni++ % numPool.length], w = size * (text.length * .95 + .6), h = size * 1.4; if (d.getAnimations) d.getAnimations().forEach(a => a.cancel());
    d.innerHTML = outText(text, size, fill, w, h, line);
    const X = Math.max(4, Math.min(innerWidth - w - 4, x - w / 2)), Y = Math.max(4, y - h / 2);
    d.animate([{ transform: `translate(${X}px,${Y + 16}px) scale(.3)`, opacity: 0 }, { transform: `translate(${X}px,${Y - 10}px) scale(1.25)`, opacity: 1, offset: .16 }, { transform: `translate(${X}px,${Y - 14}px) scale(1)`, opacity: 1, offset: .3 }, { transform: `translate(${X}px,${Y - 26}px) scale(1)`, opacity: 1, offset: .75 }, { transform: `translate(${X}px,${Y - 60}px) scale(1)`, opacity: 0 }], { duration: 950, easing: 'ease-out' });
  }
  function banner(text, sub, c1, c2, y = .3, ms = 2500) { // おいわいの 帯。タップしても ms たっても 消える
    if (ban) ban.remove();
    const s = Math.min(104, 640 / text.length);
    ban = el(`<div class="mcx-ban"><svg viewBox="0 0 760 230"><path d="M26 82l74-14v104l-74 14 26-52zM734 82l-74-14v104l74 14-26-52z" fill="${c2}"/><path d="M84 44q296-34 592 0v138q-296-34-592 0z" fill="${c1}" stroke="#fff" stroke-width="9" stroke-linejoin="round"/><path d="M104 62q276-30 552 0" fill="none" stroke="#fff" stroke-width="6" opacity=".55" stroke-linecap="round"/>${[['#13203a', .26], ['#fff', .12]].map(([c, w]) => `<text x="380" y="${108 + s * .32}" text-anchor="middle" font-size="${s}" font-weight="900" fill="${c}" stroke="${c}" stroke-width="${s * w}" stroke-linejoin="round">${text}</text>`).join('')}<text x="380" y="${108 + s * .32}" text-anchor="middle" font-size="${s}" font-weight="900" fill="${c2}">${text}</text>${sub ? `<g><rect x="230" y="172" width="300" height="52" rx="26" fill="#13203a" stroke="#fff" stroke-width="5"/><text x="380" y="208" text-anchor="middle" font-size="30" font-weight="900" fill="#ffe36a">${sub}</text></g>` : ''}</svg></div>`);
    fx.appendChild(ban); const h = ban.getBoundingClientRect().height, Y = innerHeight < 561 ? 4 : Math.max(50, innerHeight * y - h / 2), me = ban;
    const a = ban.animate([{ transform: `translateY(${Y}px) scale(.2)`, opacity: 0 }, { transform: `translateY(${Y}px) scale(1.14)`, opacity: 1, offset: .1 }, { transform: `translateY(${Y}px) scale(1)`, opacity: 1, offset: .17 }, { transform: `translateY(${Y}px) scale(1)`, opacity: 1, offset: .9 }, { transform: `translateY(${Y - 40}px) scale(1)`, opacity: 0 }], { duration: ms, fill: 'both' });
    a.onfinish = () => { me.remove(); if (ban === me) ban = null; };
  }
  document.addEventListener('pointerdown', () => { if (ban) { ban.remove(); ban = null; } }, true);
  const cols = key => guard(() => [...BY_KEY[key].fam.map(f => FCOL[f]), '#ffd24a', '#fff', '#ff7aa8']) || ['#ffd24a', '#fff'];

  /* ---------- はじめの がめん ---------- */
  const home = id('s-home'); home.prepend(el(FIELD()));
  home.appendChild(el('<a class="mcx-asobi" href="../trash/">← しさくばこ</a>'));
  const title = el(`<div id="mcx-title">${logo()}<button id="mcx-stage" type="button" aria-label="さがす"><div class="ray"></div><svg class="tab" viewBox="0 0 580 400" preserveAspectRatio="none"><rect x="4" y="4" width="572" height="392" rx="40" fill="#13203a"/><rect x="10" y="10" width="560" height="380" rx="34" fill="none" stroke="#5b6ea8" stroke-width="4"/><rect x="34" y="28" width="512" height="344" rx="22" fill="#cfeeff"/><path d="M34 280h512v70q0 22-22 22H56q-22 0-22-22z" fill="#e2b27a"/><path d="M34 280h512v10H34z" fill="#c08a50"/><path d="M150 112V80q0-16 16-16h32M382 64h32q16 0 16 16v32M430 288v32q0 16-16 16h-32M198 336h-32q-16 0-16-16v-32" fill="none" stroke="#ff7a00" stroke-width="10" stroke-linecap="round"/></svg><div class="obj"></div><div class="eg">${EGG()}</div><div class="fl2"></div><img class="mon" alt=""><span class="nm2"></span></button><p id="mcx-lead"><span>ものを うつすと、</span><span>モンスターが うまれる！</span></p></div>`);
  home.appendChild(title);
  home.querySelector('.dock').appendChild(el('<p id="mcx-safe"><span>カメラの えいぞうは、</span><span>この きかいの なかだけで つかうよ</span></p>'));
  title.querySelector('.eg svg').style.cssText = 'width:100%;height:100%';
  const q = s => title.querySelector(s); let demoT = [], di = 0, goT = 0;
  const POP = [{ transform: 'scale(0) rotate(-14deg)', opacity: 0 }, { transform: 'scale(1.15) rotate(4deg)', opacity: 1, offset: .6 }, { transform: 'scale(1)', opacity: 1 }];
  function demoStop() { demoT.forEach(clearTimeout); demoT = []; }
  function demo() {
    demoStop(); if (document.hidden || !body.classList.contains('mcx-empty') || cur !== 'home') return;
    const [o, key, c] = DEMO[di++ % DEMO.length], ob = q('.obj'), eg = q('.eg'), mo = q('.mon'), nm2 = q('.nm2'), ray = q('.ray'), T = (ms, f) => demoT.push(setTimeout(() => guard(f), ms));
    [ob, eg, mo, nm2, ray].forEach(e => { e.getAnimations().forEach(a => a.cancel()); e.style.opacity = 0; });
    ob.innerHTML = OBJ[o]; ob.firstElementChild.style.cssText = 'width:100%;height:100%'; eg.querySelectorAll('circle').forEach(x => x.setAttribute('fill', c)); mo.src = `art/${key}.webp`; nm2.textContent = BY_KEY[key].name;
    ob.style.opacity = 1; ob.animate(POP, { duration: 450 });
    T(1300, () => { q('.fl2').animate([{ opacity: .9 }, { opacity: 0 }], { duration: 350 }); ob.style.opacity = 0; eg.style.opacity = 1; eg.animate([0, 1, 2, 3, 4].flatMap(() => [{ transform: 'rotate(-9deg)' }, { transform: 'rotate(9deg)' }]), { duration: 1000, delay: 250 }); });
    T(2650, () => { eg.style.opacity = 0; ray.style.opacity = 1; mo.style.opacity = 1; nm2.style.opacity = 1; ray.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 400 });
      mo.animate([{ transform: 'translateX(-50%) translateY(20%) scale(.2)' }, { transform: 'translateX(-50%) translateY(-9%) scale(1.1)', offset: .6 }, { transform: 'translateX(-50%)' }], { duration: 520, easing: 'ease-out' }); if (cur === 'home') { const [x, y] = mid(mo); burst(x, y, 12, { ch: '★', color: '#ffb000', size: 28, r: 190, dur: 800 }); } });
    T(5000, demo);
  }
  q('#mcx-stage').addEventListener('click', () => { if (goT) return; q('#mcx-stage').animate([0, 1, 2].flatMap(() => [{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }]), { duration: 420 }); goT = setTimeout(() => { goT = 0; if (cur === 'home') go('scan'); }, 450); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { demoStop(); clearFx(); } else demo(); });

  /* ---------- カメラ がめん ---------- */
  const cam = id('cam'); cam.insertBefore(el(CORNERS), cam.querySelector('.hud'));
  const wait = el(`<div id="mcx-wait">${EGG()}</div>`); cam.insertBefore(wait, cam.querySelector('.hud'));
  cam.appendChild(el('<div id="mcx-priv"><span>えいぞうは、この きかいの なかだけで つかうよ</span></div>'));
  id('video').addEventListener('playing', () => body.classList.add('mcx-live'));
  new MutationObserver(() => body.classList.toggle('mcx-nocam', /カメラが つかえない/.test(id('scan-msg').textContent))).observe(id('scan-msg'), { childList: true, characterData: true, subtree: true });

  /* ---------- とっくん・バトルの 絵 ---------- */
  id('s-train').prepend(el(FIELD().replace(/mx([sg])\b/g, 'mxt$1')));
  id('s-battle').prepend(el(ARENA()));
  id('bt-quit').before(el('<a class="mcx-asobi" href="../trash/">← しさくばこ</a>'));
  const tbar = el('<div id="mcx-tbar"><i></i></div>'); id('tapzone').before(tbar);
  document.addEventListener('pointerdown', e => guard(() => { // 指の ところに +1 と ほし
    if (cur !== 'train' || !e.target.closest('#tapzone')) return;
    setTimeout(() => guard(() => {
      const n = +id('t-count').textContent, [x, y] = [e.clientX, e.clientY];
      num(x, y - 40, '+1', 44, '#ff7a00'); burst(x, y, 3, { ch: '★', color: '#ffd24a', size: 26, r: 80 });
      if (n && n % 10 === 0) { const h = mid(id('t-hero')); num(h[0], h[1] - h[3] * .3, ['いいぞ！', 'すごい！', 'さいこう！'][Math.min(2, n / 10 - 1)], Math.min(90, innerWidth / 6), '#ff5a5a'); burst(h[0], h[1], 14, { ch: '★', color: '#fff', size: 34, r: 200 }); snd('ok'); }
    }), 0);
  }));

  /* ---------- バトルの うごき ---------- */
  function shield(e) { const [x, y, w] = mid(e), d = POOL[pi++ % POOL.length], s = w * 1.05; d.getAnimations().forEach(a => a.cancel()); d.textContent = ''; d.style.cssText = `width:${s}px;height:${s}px;border-radius:50%;background:radial-gradient(circle,#8fe0ff22 40%,#5cc4ffaa 68%,#fff 70%,#5cc4ff66 74%,#0000 75%)`; d.animate([{ transform: `translate(${x - s / 2}px,${y - s / 2}px) scale(.4)`, opacity: 0 }, { transform: `translate(${x - s / 2}px,${y - s / 2}px) scale(1.08)`, opacity: 1, offset: .3 }, { transform: `translate(${x - s / 2}px,${y - s / 2}px) scale(1)`, opacity: 1, offset: .7 }, { transform: `translate(${x - s / 2}px,${y - s / 2}px) scale(1.1)`, opacity: 0 }], { duration: 700 }); }
  function attack(who, mv, dmg, before, max, msg) {
    const a = id('img-' + who), o = who === 'me' ? 'foe' : 'me', d = id('img-' + o); if (!a || !d) return;
    if (mv === 'guard') { shield(a); return; }
    const A = mid(a), D = mid(d), dx = D[0] - A[0], dy = D[1] - A[1], L = Math.hypot(dx, dy) || 1, k = Math.max(0, L - D[2] * .6) / L, zoom = RM ? .06 : k;
    const col = FCOL[BY_KEY[B[who].key].fam[0]], hitAt = mv === 'skill' ? 230 : 150, strong = /ばつぐん/.test(msg), weak = /いまひとつ/.test(msg);
    a.style.zIndex = 3; a.parentElement.style.zIndex = 2; d.parentElement.style.zIndex = 0;
    if (mv === 'skill') {
      a.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16,.9)', offset: .3 }, { transform: 'scale(.95,1.1)' }, { transform: 'none' }], { duration: 420 });
      for (let i = 0; i < (RM ? 1 : 4); i++) { const p = POOL[pi++ % POOL.length], s = 58 - i * 11; p.getAnimations().forEach(z => z.cancel()); p.textContent = ''; p.style.cssText = `width:${s}px;height:${s}px;border-radius:50%;background:radial-gradient(circle,#fff 25%,${col} 70%)`; p.animate([{ transform: `translate(${A[0] - s / 2}px,${A[1] - s / 2}px) scale(.5)`, opacity: 1 }, { transform: `translate(${D[0] - s / 2}px,${D[1] - s / 2}px) scale(1.2)`, opacity: 1 }], { duration: 230, delay: i * 32, easing: 'ease-in' }); }
    } else a.animate([{ transform: 'none' }, { transform: `translate(${-dx * .05}px,${-dy * .05}px) scale(1.05,.95)`, offset: .12 }, { transform: `translate(${dx * zoom}px,${dy * zoom}px) scale(1.08)`, offset: .32, easing: 'ease-out' }, { transform: 'none' }], { duration: 480, easing: 'ease-in' });
    const bar = d.parentElement.querySelector('.hp>i'); if (bar && dmg > 0) bar.animate([{ width: before / max * 100 + '%' }, { width: before / max * 100 + '%', offset: .3 }, { width: (before - dmg) / max * 100 + '%' }], { duration: 650 });
    at(hitAt, () => {
      if (dmg <= 0) { num(D[0], D[1] - D[3] * .2, 'ミス！', 52, '#7f8bb0'); d.animate([{ transform: 'none' }, { transform: `translateX(${o === 'me' ? -40 : 40}px) rotate(${o === 'me' ? -8 : 8}deg)` }, { transform: 'none' }], { duration: 380 }); return; }
      const j = RM ? 3 : strong ? 24 : 14, F = 'drop-shadow(0 6px 5px #0005)';
      d.animate([{ transform: 'none', filter: F + ' brightness(2.4)' }, { transform: `translateX(${j}px) rotate(5deg)`, filter: F + ' brightness(2)' }, { transform: `translateX(${-j}px) rotate(-5deg)`, filter: F + ' brightness(1.2)' }, { transform: `translateX(${j * .5}px)`, filter: F + ' brightness(1)' }, { transform: 'none', filter: F }], { duration: 420 });
      burst(D[0], D[1], strong ? 14 : weak ? 4 : 8, { ch: strong ? '★' : '', color: strong ? '#ffd24a' : '#fff', size: strong ? 38 : 18, r: strong ? D[2] * .9 : D[2] * .6 });
      num(D[0], D[1] - D[3] * .22, String(dmg), strong ? 92 : weak ? 44 : 66, strong ? '#ff9d1f' : weak ? '#8a93ad' : '#ff4a3a');
      if (strong) num(D[0], D[1] + D[3] * .24, 'ばつぐん！', 38, '#ffb000');
      if (strong && !RM) id('s-battle').animate([{ transform: 'none' }, { transform: 'translate(6px,4px)' }, { transform: 'translate(-6px,-3px)' }, { transform: 'none' }], { duration: 220 });
    });
  }
  const um = window.useMove;
  window.useMove = function (att, def, mv) {
    const h = def ? def.hp : 0, r = um.apply(this, arguments);
    guard(() => { if (TEST.fast || !B) return; const who = att === B.me ? 'me' : 'foe', dmg = h - def.hp; at(0, () => { if (cur === 'battle' && B && id('s-battle').classList.contains('on')) attack(who, mv, dmg, h, def.st.hp, r); }); });
    return r;
  };
  const ec = window.endCheck;
  window.endCheck = function () {
    const b = B, was = b && b.over, lv = b && b.mon ? b.mon.lv : 0, r = ec.apply(this, arguments);
    guard(() => {
      body.classList.remove('mcx-busy');
      if (!b || was || !b.over) return; body.classList.add('mcx-over');
      const sub = b.mon.lv > lv ? `レベル ${b.mon.lv}！` : '';
      at(TEST.fast ? 0 : 380, () => {
        if (cur !== 'battle') return; if (!id('s-battle').classList.contains('on')) { banner(b.captured ? 'なかまに なった！' : b.won ? 'かった！' : 'いい しょうぶ！', sub, b.won ? '#ffd24a' : '#a8e6ff', b.won ? '#ff6a00' : '#2f8fe0'); return; } const me = id('img-me'), foe = id('img-foe'), m = mid(me), f = mid(foe), C = cols(b.me.key);
        const hop = (e, n) => e.animate([{ transform: 'none' }, { transform: 'scale(1.1,.88)', offset: .15 }, { transform: 'translateY(-46px) scale(.95,1.08)', offset: .5 }, { transform: 'scale(1.08,.92)', offset: .88 }, { transform: 'none' }], { duration: 480, iterations: RM ? 1 : n });
        if (b.captured) { banner('なかまに なった！', sub, '#ff8fbb', '#e23d86'); hop(me, 4); hop(foe, 4); confetti(innerWidth / 2, innerHeight * .45, 34, C); burst(f[0], f[1], 12, { ch: '♥', color: '#ff4a8a', size: 44, r: 190, dur: 1100 }); }
        else if (b.won) { banner('かった！', sub, '#ffd24a', '#ff6a00'); hop(me, 4); confetti(innerWidth / 2, innerHeight * .5, 40, C); burst(m[0], m[1], 10, { ch: '★', color: '#ffd24a', size: 40, r: 190, dur: 900 }); foe.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(12px) rotate(9deg) scale(.92)', opacity: .5 }], { duration: 500, fill: 'forwards' }); }
        else { banner('いい しょうぶ！', sub, '#a8e6ff', '#2f8fe0'); hop(foe, 2); burst(m[0], m[1] - 10, 8, { ch: '★', color: '#bff0ff', size: 30, r: 130, dur: 900 }); }
      });
    });
    return r;
  };
  const tn = window.turn;
  window.turn = function () { guard(() => { if (B && !B.over && !B.busy) body.classList.add('mcx-busy'); }); return tn.apply(this, arguments); };

  /* ---------- うまれた・しんか・とっくん おわり ---------- */
  const rv = window.reveal;
  window.reveal = function (m, label, opt) {
    const r = rv.apply(this, arguments);
    guard(() => { const h = mid(id('enc-hero')), e = id('s-enc'); e.style.setProperty('--hx', h[0] + 'px'); e.style.setProperty('--hy', h[1] + 'px'); const nw = opt && opt.isNew !== undefined ? opt.isNew : lastNew; at(260, () => { if (cur !== 'enc') return; const [x, y, w] = mid(id('enc-hero')); confetti(x, y, nw ? 40 : 14, cols(m.key)); burst(x, y, nw ? 14 : 8, { ch: opt && opt.dup ? '🍙' : '★', color: '#ffb000', size: 38, r: Math.min(w, 300) * .8, dur: 900 }); }); });
    return r;
  };
  id('b-evo-yes').addEventListener('click', () => { id('evo-art').classList.remove('mcx-lit'); at(2230 * K(), () => { if (cur !== 'evo') return; const e = id('evo-art'), [x, y] = mid(e); e.classList.add('mcx-lit'); confetti(x, y, 40, cols(evoKey)); burst(x, y, 16, { ch: '★', color: '#ffd24a', size: 44, r: 260, dur: 1000 }); }); });
  const oe = window.offerEvo; window.offerEvo = function () { id('evo-art').classList.remove('mcx-lit'); return oe.apply(this, arguments); };
  const st = window.startTrain; window.startTrain = function () { const r = st.apply(this, arguments); guard(() => { const i = tbar.firstElementChild; i.className = ''; void i.offsetWidth; i.className = 'on'; }); return r; };
  const ft = window.finishTrain;
  window.finishTrain = function (n) {
    const o = curMon, lv = o ? o.lv : 0, r = ft.apply(this, arguments);
    guard(() => { if (cur !== 'detail') return; const [x, y] = mid(id('d-hero')); banner(n >= 20 ? 'すごい！' : 'がんばった！', o.lv > lv ? `レベル ${o.lv}！` : `${n}かい！`, '#b6f09a', '#2f9a4a', .42, 1900); confetti(x, y, Math.min(36, 10 + n), cols(o.key)); snd('gauge', 6); });
    return r;
  };

  /* ---------- がめんが かわるとき ---------- */
  function sync(name) {
    body.dataset.mcx = name; body.classList.toggle('mcx-empty', !S.mons.length);
    if (name === 'home') demo(); else demoStop();
  }
  const sh = window.showHome; window.showHome = function () { const r = sh.apply(this, arguments); guard(() => sync(cur)); return r; };
  const g0 = window.go;
  window.go = function (name) { guard(() => { clearFx(); demoStop(); clearTimeout(goT); goT = 0; body.classList.remove('mcx-over', 'mcx-busy', 'mcx-live', 'mcx-nocam'); }); const r = g0.apply(this, arguments); guard(() => sync(name)); return r; };
  // なかまが いないときの あんないに、つぎへ すすむ ボタン
  ['box-grid', 'bp-grid', 'sy-grid'].forEach(g => new MutationObserver(() => { const n = id(g).querySelector(':scope>.note'); if (!n || n.querySelector('button')) return; const b = el('<button class="main mcx-gosearch" type="button">📷 さがす</button>'); b.addEventListener('click', () => { wildPend = null; go('scan'); }); n.appendChild(b); }).observe(id(g), { childList: true }));
  id('bt-ring').addEventListener('click', clearFx);
  sync(cur);
})();
