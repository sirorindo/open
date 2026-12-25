// 画面の表示：中央下に残弾と HP、上に残り敵数、まん中に照準。変わったときだけ書きかえる（軽くするため）
const DEG = Math.PI / 180;
const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      enemy: $('enemyCount'), ammoNow: $('ammoNow'), ammoMax: $('ammoMax'), ammo: $('ammo'), reload: $('reload'),
      hpFill: $('hpfill'), hpNum: $('hpnum'), hpBar: $('hpbar'), cross: $('cross'), hit: $('hitmark'),
      toast: $('toast'), vignette: $('vignette'), pop: $('pop'), topbar: $('topbar'),
    };
    this.prev = {};
    this.hitT = 0; this.toastT = 0;
    this.marks = [...document.querySelectorAll('#marks .mk')];
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  set(key, val, fn) { if (this.prev[key] !== val) { this.prev[key] = val; fn(val); } }

  setEnemies(n) { this.set('enemies', n, (v) => { this.el.enemy.textContent = v; }); }

  // ミッション：上の帯に「ウェーブ 2/5」と のこり。ボスのときは 弱点3つの ゲージ
  setWave(i, total, left, boss, bossWave) {
    this.set('wave', `${i + 1}/${total}`, (v) => { $('waveNum').textContent = v; });
    this.set('bossOn', !!bossWave, (v) => { $('topbar').classList.toggle('boss', v); });
    if (bossWave) (boss ? boss.hpLeft : [1, 1, 1]).forEach((k, n) => this.set('bh' + n, k.toFixed(2), (v) => { $('bossbar').children[n].firstChild.style.transform = `scaleX(${v})`; $('bossbar').children[n].classList.toggle('off', +v <= 0); }));
    else this.setEnemies(left);
  }
  gun(id) { this.set('gun', id, (v) => { for (const u of document.querySelectorAll('.gunNow')) u.setAttribute('href', `#gun_${v}`); }); }
  // つぎのウェーブの よこく
  card(w, i, total) {
    $('wcArt').setAttribute('href', '#' + w.art);
    $('wcNo').textContent = w.boss ? 'さいごの ウェーブ' : `ウェーブ ${i + 1} / ${total}`;
    $('wcTitle').textContent = w.title; $('wcHint').textContent = w.hint; $('wcNew').hidden = !w.isNew;
    const c = $('wavecard'); c.className = w.boss ? 'boss' : ''; c.hidden = false; this.cardT = 2.9;
    if (!this.calm && c.animate) c.animate([{ transform: 'translateX(-50%) scale(.4)', opacity: 0 }, { transform: 'translateX(-50%) scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'translateX(-50%) scale(1)' }], { duration: 340, easing: 'ease-out' });
  }
  cardOff() { this.cardT = 0; $('wavecard').hidden = true; }

  clearVignette() { this.prev.vig = '0.00'; this.el.vignette.style.opacity = 0; }

  toastMsg(text, secs = 1) {
    this.el.toast.textContent = text; this.el.toast.hidden = false; this.toastT = secs;
    if (!this.calm && this.el.toast.animate) this.el.toast.animate([{ scale: '0.5', opacity: 0 }, { scale: '1.18', opacity: 1, offset: 0.6 }, { scale: '1' }], { duration: 220, easing: 'ease-out' });
  }

  // たおした瞬間：まん中から 光の輪、のこりの数が はずむ
  killPop() {
    if (this.calm || !this.el.pop.animate) return;
    this.el.pop.animate([{ transform: 'scale(0.25)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.1,.7,.3,1)' });
    this.el.topbar.animate([{ scale: '1' }, { scale: '1.22' }, { scale: '1' }], { duration: 300, easing: 'ease-out' });
  }

  // 近い敵 3体の場所：見えていれば頭の上の三角、画面の外なら ふちの矢印。突っこんでくる敵は黄色
  updateMarkers(enemies, camera, eye) {
    const near = this.near || (this.near = []);
    near.length = 0;
    for (const e of enemies.list) if (e.alive && !e.noAim && !e.small) { e._md = e.center.distanceToSquared(eye); near.push(e); }
    near.sort((a, b) => a._md - b._md);
    const W = window.innerWidth, H = window.innerHeight;
    const v = this._mv || (this._mv = eye.clone());
    for (let i = 0; i < this.marks.length; i++) {
      const el = this.marks[i], e = near[i];
      if (!e) { this.set('mkS' + i, '', () => { el.className = 'mk'; }); continue; }
      v.copy(e.center); v.y += e.radius + 0.35;
      v.applyMatrix4(camera.matrixWorldInverse);
      const behind = v.z > -0.1;
      const f = 1 / Math.tan((camera.fov * DEG) / 2);
      let nx = 0, ny = 0;
      if (!behind) { nx = (v.x * f) / (camera.aspect * -v.z); ny = (v.y * f) / -v.z; }
      const hot = e.state === 'charge' || e.state === 'dive';
      let x, y, rot = 0, cls;
      if (!behind && Math.abs(nx) < 0.94 && Math.abs(ny) < 0.9) {
        x = (nx * 0.5 + 0.5) * W; y = (0.5 - ny * 0.5) * H - 12; cls = 'mk see';
      } else {
        // 画面の外：その方向の ふち（だ円）へ
        let dx = v.x, dy = v.y;
        if (behind) dy = Math.min(dy, 0) - 0.3 * Math.abs(v.z);
        const a = Math.atan2(-dy, dx);
        const rx = W / 2 - 46, ry = H / 2 - Math.min(H * 0.24, 120);
        x = W / 2 + Math.cos(a) * rx; y = H / 2 + Math.sin(a) * ry; rot = a / DEG; cls = 'mk edge';
      }
      if (hot) cls += ' hot';
      this.set('mkS' + i, cls, (c) => { el.className = c; });
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(0)}deg)`;
    }
  }

  hitMarker(kill) {
    this.hitT = kill ? 0.32 : 0.16;
    this.el.hit.classList.toggle('kill', !!kill);
  }

  update(dt, s) {
    const { player: p, weapon: w, camera } = s;
    // 残弾
    this.set('ammo', w.ammo, (v) => { this.el.ammoNow.textContent = v; });
    this.set('ammoMax', w.cfg.mag, (v) => { this.el.ammoMax.textContent = `/ ${v}`; });
    const cls = w.ammo === 0 ? 'empty' : w.ammo <= w.cfg.mag * 0.25 ? 'low' : '';
    this.set('ammoCls', cls, (v) => { this.el.ammo.className = v; });
    this.set('reload', w.reloading, (v) => { this.el.reload.hidden = !v; });
    // HP
    const hp = Math.ceil(p.hp);
    this.set('hp', hp, (v) => {
      this.el.hpFill.style.transform = `scaleX(${v / p.maxHp})`;
      this.el.hpNum.textContent = `♥ ${v}`;
      this.el.hpBar.classList.toggle('low', v <= 30);
    });
    // 照準の広がり（弾のばらつきに合わせる）
    const spread = w.spreadDeg * DEG;
    const px = Math.tan(spread) / Math.tan((camera.fov * DEG) / 2) * (window.innerHeight / 2);
    const gap = Math.round(Math.max(3, px + 3));
    this.set('gap', gap, (v) => { this.el.cross.style.setProperty('--g', v + 'px'); });
    const crossOp = w.reloading || p.sprinting ? 0.25 : 1;
    this.set('crossOp', crossOp, (v) => { this.el.cross.style.opacity = v; });
    this.set('ads', s.ads > 0.6, (v) => { this.el.cross.classList.toggle('ads', v); });
    this.set('onT', !!s.onTarget, (v) => { this.el.cross.classList.toggle('ontarget', v); });
    // 当たりの印
    this.hitT = Math.max(0, this.hitT - dt);
    const ho = this.hitT > 0 ? Math.min(1, this.hitT * 8) : 0;
    this.set('hitO', ho.toFixed(2), (v) => { this.el.hit.style.opacity = v; });
    // ダメージの赤いふち
    const vig = Math.max(p.hurtT * 0.9, p.hp < 30 ? 0.35 + Math.sin(performance.now() / 250) * 0.1 : 0);
    this.set('vig', vig.toFixed(2), (v) => { this.el.vignette.style.opacity = v; });
    if (this.cardT > 0) { this.cardT -= dt; if (this.cardT <= 0) this.cardOff(); }
    // お知らせ
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.el.toast.hidden = true;
    }
  }
}
