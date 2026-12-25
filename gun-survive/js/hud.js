// 画面の表示：中央下に残弾と HP、上に残り敵数、まん中に照準。変わったときだけ書きかえる（軽くするため）
const DEG = Math.PI / 180;
const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      enemy: $('enemyCount'), ammoNow: $('ammoNow'), ammoMax: $('ammoMax'), ammo: $('ammo'), reload: $('reload'),
      hpFill: $('hpfill'), hpNum: $('hpnum'), hpBar: $('hpbar'), cross: $('cross'), hit: $('hitmark'),
      toast: $('toast'), vignette: $('vignette'),
    };
    this.prev = {};
    this.hitT = 0; this.toastT = 0;
  }

  set(key, val, fn) { if (this.prev[key] !== val) { this.prev[key] = val; fn(val); } }

  setEnemies(n) { this.set('enemies', n, (v) => { this.el.enemy.textContent = v; }); }

  clearVignette() { this.prev.vig = '0.00'; this.el.vignette.style.opacity = 0; }

  toastMsg(text, secs = 1) {
    this.el.toast.textContent = text; this.el.toast.hidden = false; this.toastT = secs;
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
      this.el.hpNum.textContent = `HP ${v}`;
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
    // お知らせ
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.el.toast.hidden = true;
    }
  }
}
