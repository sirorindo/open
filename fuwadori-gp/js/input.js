// キーボード・タッチ・ゲームパッドを1つの操作にまとめる。指は1本ずつ番号で追うので同時押しできる
export class Input {
  constructor(stick, knob, btn, zone, item) {
    this.keys = {}; this.sx = 0; this.sy = 0; this.touchCharge = false; this.touch = matchMedia('(pointer: coarse)').matches; this.pressed = {}; this.onKey = () => { };
    addEventListener('keydown', e => { if (e.target.tagName === 'SELECT') return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && document.body.dataset.state === 'race') e.preventDefault(); if (e.repeat && ['result', 'pause'].includes(document.body.dataset.state)) e.preventDefault(); if (!e.repeat) { this.onKey(e.code); if (e.code === 'KeyE' || e.code === 'KeyZ') this.useQ = true; } this.keys[e.code] = true; });
    addEventListener('keyup', e => { this.keys[e.code] = false; }); addEventListener('blur', () => this.reset());
    let id = null, cx = 0, cy = 0;
    const move = e => { const R = stick.clientWidth * .36; let x = (e.clientX - cx) / R, y = (e.clientY - cy) / R, l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.sx = Math.abs(x) < .12 ? 0 : x; this.sy = Math.abs(y) < .25 ? 0 : -y; knob.style.transform = `translate(${x * R}px,${y * R}px)`; };
    const end = e => { if (e.pointerId !== id) return; id = null; this.sx = this.sy = 0; knob.style.transform = ''; };
    // パッドのまわり（zone）に指を置いても、パッドの中心を基準に曲がれる
    for (const el of [stick, zone]) { el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e); });
      el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end); }
    const bids = new Set(); btn.addEventListener('pointerdown', e => { e.preventDefault(); bids.add(e.pointerId); btn.setPointerCapture(e.pointerId); this.touchCharge = true; btn.classList.add('on'); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(n, e => { if (bids.delete(e.pointerId) && !bids.size) { this.touchCharge = false; btn.classList.remove('on'); } });
    item.addEventListener('pointerdown', e => { e.preventDefault(); this.useQ = true; item.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) item.addEventListener(n, () => item.classList.remove('on'));
    this.idle = () => id === null; this.knob = knob; this.tilt = null; // tilt は、傾きで曲がるときだけ入る
    this.clearTouch = () => { id = null; bids.clear(); knob.style.transform = ''; btn.classList.remove('on'); };
  }
  reset() { this.keys = {}; this.sx = this.sy = 0; this.touchCharge = false; this.useQ = false; this.clearTouch?.(); }
  read() {
    const k = this.keys; let s = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0) + (this.tilt?.live ? 0 : this.sx), p = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0) + this.sy, c = k.Space || k.ShiftLeft || k.ShiftRight || this.touchCharge, b = k.ArrowDown || k.KeyS;
    if (this.tilt?.live) { const t = this.tilt.steer; s += t; if (this.idle()) this.knob.style.transform = `translateX(${t * 60}px)`; this.tilted = true; } // 指が触れていても、曲がるのは傾きだけ。上下は指で使える
    else if (this.tilted) { this.tilted = false; if (this.idle()) this.knob.style.transform = ''; }
    let gp = null; try { gp = [...navigator.getGamepads()].find(x => x && x.connected); } catch { }
    if (gp) { const B = i => gp.buttons[i]?.pressed; if (Math.abs(gp.axes[0]) > .15) s += gp.axes[0]; if (Math.abs(gp.axes[1]) > .3) p -= gp.axes[1]; s += (B(15) ? 1 : 0) - (B(14) ? 1 : 0); p += (B(12) ? 1 : 0) - (B(13) ? 1 : 0); c ||= B(0) || B(5) || B(7); b ||= B(6);
      const st = B(9) || (B(0) && document.body.dataset.state !== 'race'); if (st && !this.pressed.st) this.onKey(B(9) ? 'PadStart' : 'Enter'); this.pressed.st = st; const u = B(2) || B(4); if (u && !this.pressed.u) this.useQ = true; this.pressed.u = u; const w = B(3); if (w && !this.pressed.w) this.onKey('KeyV'); this.pressed.w = w; }
    const cl = v => Math.max(-1, Math.min(1, v)); return { steer: cl(s), pitch: cl(p), charge: !!c, brake: !!b, use: !!this.useQ, back: cl(p) < -.4 }; // use は使ったら main 側で消す
  }
}
