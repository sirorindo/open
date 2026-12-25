// 指の操作：左は うごくスティック、右は なぞって ねらう。「うつ」などのボタンは、押したまま ずらすと ねらいも うごく。
// 指ごと（pointerId）に覚え、はなす・取り消し・一時停止で かならず 0 にもどす。
const $ = (id) => document.getElementById(id);
const R = 58;          // スティックの たおせる はば（px）
const LOOK = 2.0;      // なぞった 1px を マウスの何px ぶんにするか

export class TouchPad {
  constructor(input) {
    this.input = input;
    this.root = $('touch'); this.base = $('stick'); this.knob = $('knob');
    this.ptrs = new Map();   // pointerId → {role, x, y, ox, oy, btn}
    this.x = 0; this.y = 0; this.full = 0; this.lookX = 0; this.lookY = 0;
    this.fire = false; this.jump = false; this.reload = false; this.swap = false; this.ads = false;
    this.shown = false; this.moved = 0; this.looked = 0; this.held = false; this.dragPx = 0;

    // どの機器でも、指でさわったら「指」に切りかえる（mousedown のふりをした入力に負けないよう先に見る）
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') { if (input.lastDevice === 'touch') input.lastDevice = 'mouse'; return; }
      input.lastDevice = 'touch'; input.touchAt = performance.now();
    }, { capture: true, passive: true });
    addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') input.touchAt = performance.now(); }, { capture: true, passive: true });

    this.root.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.move(e));
    for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => this.up(e));
    addEventListener('blur', () => this.releaseAll());
    // 2回タップの拡大・長押しの虫めがねを出さない（iPad）
    this.root.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  show(on) {
    if (on === this.shown) return;
    this.shown = on;
    this.root.hidden = !on;
    document.body.classList.toggle('touchmode', on);
    if (!on) this.releaseAll();
  }

  down(e) {
    e.preventDefault();
    const btn = e.target.closest('[data-t]');
    const p = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, btn, role: 'look' };
    if (btn) {
      btn.classList.add('down');
      const k = btn.dataset.t;
      if (k === 'jump') this.jump = true;
      if (k === 'reload') this.reload = true;
      if (k === 'swap') this.swap = true;
      if (k === 'ads') { this.ads = !this.ads; btn.classList.toggle('on', this.ads); }
    } else if (e.clientX < innerWidth * 0.45) {
      // 2本めの指は見るほうに回す
      if (![...this.ptrs.values()].some((q) => q.role === 'move')) p.role = 'move';
    }
    if (p.role === 'move') {
      // 輪が画面から はみ出さないように、中心を少し内側へ
      const m = 74;
      p.ox = Math.max(m, p.x); p.oy = Math.min(innerHeight - m, Math.max(m, p.y));
      this.base.style.left = p.ox + 'px'; this.base.style.top = p.oy + 'px'; this.base.style.bottom = 'auto';
      this.base.classList.add('down');
      this.setStick(p);
    }
    this.ptrs.set(e.pointerId, p);
    this.refresh();
  }

  move(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    if (p.role === 'move') { p.x = e.clientX; p.y = e.clientY; this.setStick(p); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    this.lookX += dx * LOOK; this.lookY += dy * LOOK;
    this.dragPx += Math.hypot(dx, dy); this.looked += Math.hypot(dx, dy);
  }

  up(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    this.ptrs.delete(e.pointerId);
    if (p.btn && ![...this.ptrs.values()].some((q) => q.btn === p.btn)) p.btn.classList.remove('down');
    if (p.role === 'move') this.homeStick();
    this.refresh();
  }

  refresh() {
    const all = [...this.ptrs.values()];
    this.fire = all.some((p) => p.btn && p.btn.dataset.t === 'fire');
    this.held = all.some((p) => p.role === 'look');
  }

  setStick(p) {
    let dx = p.x - p.ox, dy = p.y - p.oy;
    const m = Math.hypot(dx, dy);
    this.full = m / R;
    if (m > R) { dx *= R / m; dy *= R / m; }
    this.knob.style.transform = `translate(${dx}px,${dy}px)`;
    const n = Math.min(1, m / R), k = n < 0.16 ? 0 : (n - 0.16) / 0.84;
    this.x = m ? (dx / Math.min(m, R)) * k : 0;
    this.y = m ? -(dy / Math.min(m, R)) * k : 0;
  }

  homeStick() {
    this.x = this.y = this.full = 0;
    this.knob.style.transform = '';
    this.base.style.left = this.base.style.top = this.base.style.bottom = '';
    this.base.classList.remove('down');
  }

  releaseAll() {
    this.ptrs.clear();
    this.homeStick();
    this.fire = this.jump = this.reload = this.swap = this.held = false;
    this.lookX = this.lookY = this.dragPx = 0;
    this.root.querySelectorAll('.down').forEach((b) => b.classList.remove('down'));
  }
  // 新しく始めるとき：のぞきこみも もどす
  reset() {
    this.releaseAll(); this.ads = false; this.moved = 0; this.looked = 0;
    this.root.querySelectorAll('.on').forEach((b) => b.classList.remove('on'));
  }

  // フレームの最後：1回だけの入力を消す
  endFrame() { this.jump = this.reload = this.swap = false; this.lookX = this.lookY = this.dragPx = 0; }
}
