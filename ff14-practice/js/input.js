// 入力: ゲームパッド(Gamepad API)とキーボードを、同じ「どのセットのどのスロット」に変換する。
import { PAD, KEYBOARD } from './bindings.js';

export class Input {
  constructor() {
    this.keys = new Set(); this.prevPad = {}; this.onSlot = () => {};
    this.l2 = false; this.r2 = false; this.wl = false; this.wr = false;
    this.lastL2 = -1e9; this.lastR2 = -1e9; this.l2Release = -1e9; this.r2Release = -1e9;
    this.camDelta = { yaw: 0, pitch: 0, zoom: 0 }; this.faceReq = false;
    this.padName = ''; this.lastBtn = '';
    addEventListener('keydown', (e) => {
      if (e.repeat) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      this.keys.add(k);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(e.key)) e.preventDefault();
      const m = /^Digit([1-8])$/.exec(e.code), i = m ? Number(m[1]) - 1 : -1;
      if (i >= 0) this.onSlot(this.kbSet(), i);
      if (k === 'f') this.faceReq = true;
      if (k === 'Escape') this.resetReq = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
    addEventListener('blur', () => this.keys.clear());
    let drag = null;
    addEventListener('mousedown', (e) => { if (e.target.tagName === 'CANVAS') drag = [e.clientX, e.clientY]; });
    addEventListener('mouseup', () => (drag = null));
    addEventListener('mousemove', (e) => { if (drag) { this.camDelta.yaw -= (e.clientX - drag[0]) * 0.005; this.camDelta.pitch += (e.clientY - drag[1]) * 0.005; drag = [e.clientX, e.clientY]; } });
    addEventListener('wheel', (e) => { this.camDelta.zoom += e.deltaY * 0.01; }, { passive: true });
  }
  kbSet() { const l = this.keys.has(KEYBOARD.L2.toLowerCase()) || this.keys.has('Shift'), r = this.keys.has(KEYBOARD.R2); return l && r ? 'LR' : l ? 'L2' : r ? 'R2' : 'base'; }
  currentSet() {
    if (this.wl) return 'WL'; if (this.wr) return 'WR';
    const l = this.l2 || this.keys.has('Shift'), r = this.r2 || this.keys.has(KEYBOARD.R2);
    return l && r ? 'LR' : l ? 'L2' : r ? 'R2' : 'base';
  }
  pad() { const g = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find((x) => x && x.connected); return g || null; }
  // 毎フレーム呼ぶ。戻り値: 移動ベクトル(画面基準)
  poll(nowMs) {
    const g = this.pad(), v = { x: 0, y: 0 };
    if (this.keys.has('a') || this.keys.has('ArrowLeft')) v.x -= 1;
    if (this.keys.has('d') || this.keys.has('ArrowRight')) v.x += 1;
    if (this.keys.has('w') || this.keys.has('ArrowUp')) v.y += 1;
    if (this.keys.has('s') || this.keys.has('ArrowDown')) v.y -= 1;
    if (this.keys.has('q')) this.camDelta.yaw += 0.04; if (this.keys.has('e')) this.camDelta.yaw -= 0.04;
    if (!g) { this.padName = ''; return v; }
    this.padName = g.id + (g.mapping === 'standard' ? '' : '（標準配置ではありません）');
    const dz = PAD.deadzone, ax = (i) => (Math.abs(g.axes[i] || 0) < dz ? 0 : g.axes[i]);
    v.x += ax(0); v.y -= ax(1);
    this.camDelta.yaw -= ax(2) * 0.04; this.camDelta.pitch += ax(3) * 0.03;
    const down = (i) => !!(g.buttons[i] && g.buttons[i].pressed), edge = (i) => down(i) && !this.prevPad[i];
    // L2/R2 とその二回押し
    const l2 = down(PAD.L2), r2 = down(PAD.R2);
    if (edge(PAD.L2)) { if (nowMs - this.l2Release < PAD.doublePressMs) this.wl = true; this.lastL2 = nowMs; }
    if (edge(PAD.R2)) { if (nowMs - this.r2Release < PAD.doublePressMs) this.wr = true; this.lastR2 = nowMs; }
    if (!l2 && this.l2) { this.l2Release = nowMs; this.wl = false; }
    if (!r2 && this.r2) { this.r2Release = nowMs; this.wr = false; }
    this.l2 = l2; this.r2 = r2;
    const set = this.currentSet();
    PAD.slots.forEach((b, i) => { if (edge(b)) this.onSlot(set, i); });
    if (edge(PAD.L1)) this.faceReq = true;
    g.buttons.forEach((b, i) => { if (edge(i)) this.lastBtn = `ボタン${i}`; });
    for (let i = 0; i < g.buttons.length; i++) this.prevPad[i] = down(i);
    return v;
  }
  takeCam() { const d = this.camDelta; this.camDelta = { yaw: 0, pitch: 0, zoom: 0 }; return d; }
}
