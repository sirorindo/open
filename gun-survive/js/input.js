// 入力：キーボード・マウス（PC の確認用）とコントローラ（Gamepad API の標準配置）
// 標準配置：0=A 1=B 2=X 3=Y 4=LB 5=RB 6=LT 7=RT 8=Back 9=Start 10=L3 11=R3 12〜15=十字キー
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

// まるい不感帯：中心のぶれを消し、外側へ向けて 0→1 にのばしなおす
export function radialDeadzone(x, y, inner = 0.14, outer = 0.96) {
  const m = Math.hypot(x, y);
  if (m < inner) return [0, 0, 0];
  const n = Math.min(1, (m - inner) / (outer - inner));
  return [(x / m) * n, (y / m) * n, n];
}

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.keyPressed = new Set();
    this.mouseDX = 0; this.mouseDY = 0;
    this.mouseL = false; this.mouseR = false;
    this.locked = false;
    this.pad = null;          // 今の Gamepad
    this.padId = '';
    this.padButtons = [];     // 今回の押し状態
    this.padPrev = [];        // 前回の押し状態
    this.padAxes = [0, 0, 0, 0];
    this.lastDevice = 'none'; // 'pad' | 'mouse' | 'touch'
    this.touch = null;        // 指の操作（touch.js の TouchPad）
    this.touchAt = -1e9;      // 最後に指でさわった時刻
    this.onPadChange = null;

    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.code;
      this.keys.add(k); this.keyPressed.add(k);
      this.lastDevice = 'mouse';
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(k)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseL = this.mouseR = false; });
    addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const mx = e.movementX || 0, my = e.movementY || 0;
      // ロック直後の数回と、カーソルを中央へ戻すときの大きな飛びは捨てる（ブラウザのくせ）
      if (this.skipMoves > 0) { this.skipMoves--; return; }
      if (Math.abs(mx) > innerWidth / 3 || Math.abs(my) > innerHeight / 3) return;
      this.mouseDX += mx; this.mouseDY += my;
      this.lastDevice = 'mouse';
    });
    canvas.addEventListener('mousedown', (e) => {
      if (performance.now() - this.touchAt < 1200) return; // 指のタップのあとに届く にせのマウス入力
      if (e.button === 0) this.mouseL = true;
      if (e.button === 2) this.mouseR = true;
      this.lastDevice = 'mouse';
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseL = false;
      if (e.button === 2) this.mouseR = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      this.skipMoves = 2;
      if (!this.locked) { this.mouseL = this.mouseR = false; }
    });
    addEventListener('gamepadconnected', () => this.poll());
    addEventListener('gamepaddisconnected', () => this.poll());
  }

  requestLock() {
    if (!this.canvas.requestPointerLock) return;
    if (this.lastDevice === 'touch') return;
    if (matchMedia('(pointer: coarse)').matches) return; // タッチ端末では使わない
    try {
      const r = this.canvas.requestPointerLock();
      if (r && r.catch) r.catch(() => {});
    } catch (e) { /* 使えない環境 */ }
  }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  // 毎フレームの最初に呼ぶ
  poll() {
    let pad = null;
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of list || []) { if (p && p.connected !== false) { pad = p; break; } }
    const prevId = this.padId;
    this.pad = pad;
    this.padId = pad ? pad.id : '';
    if (prevId !== this.padId && this.onPadChange) this.onPadChange(pad);
    this.padPrev = this.padButtons;
    this.padButtons = [];
    if (pad) {
      for (let i = 0; i < pad.buttons.length; i++) {
        const b = pad.buttons[i];
        const v = typeof b === 'object' ? b.value : b;
        const pressed = typeof b === 'object' ? (b.pressed || v > 0.5) : v > 0.5;
        this.padButtons.push(pressed ? Math.max(v, 1e-3) : v);
      }
      for (let i = 0; i < 4; i++) this.padAxes[i] = pad.axes[i] || 0;
      // 何か入力があればコントローラを使っているとみなす
      if (this.padButtons.some((v) => v > 0.5) || this.padAxes.some((a) => Math.abs(a) > 0.3)) this.lastDevice = 'pad';
    } else {
      this.padAxes.fill(0);
    }
  }

  // フレームの最後に呼ぶ：一回だけの入力を消す
  endFrame() {
    this.keyPressed.clear();
    this.mouseDX = 0; this.mouseDY = 0;
    if (this.touch) this.touch.endFrame();
  }

  btn(i) { return (this.padButtons[i] || 0) > 0.5; }
  btnValue(i) { return this.padButtons[i] || 0; }
  btnPressed(i) { return (this.padButtons[i] || 0) > 0.5 && !((this.padPrev[i] || 0) > 0.5); }
  key(code) { return this.keys.has(code); }
  keyHit(code) { return this.keyPressed.has(code); }

  // ゲーム中の操作をまとめて返す
  read() {
    const a = this.padAxes;
    const [lx, ly] = radialDeadzone(a[0], a[1], 0.16, 0.95);
    const [rx, ry, rm] = radialDeadzone(a[2], a[3], 0.12, 0.96);
    let mx = lx, my = -ly;
    if (this.key('KeyW') || this.key('ArrowUp')) my += 1;
    if (this.key('KeyS') || this.key('ArrowDown')) my -= 1;
    if (this.key('KeyA') || this.key('ArrowLeft')) mx -= 1;
    if (this.key('KeyD') || this.key('ArrowRight')) mx += 1;
    // 指：左のスティックと、右の なぞり・ボタンを足す
    const T = this.touch && this.touch.shown ? this.touch : null;
    if (T) { mx += T.x; my += T.y; }
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }
    const lt = Math.max(this.btnValue(BTN.LT), 0), rt = Math.max(this.btnValue(BTN.RT), 0);
    return {
      moveX: mx, moveY: my,
      // 右スティック：曲線をかけて、小さい入力で細かく狙えるように
      stickX: rm > 0 ? (rx / rm) * Math.pow(rm, 1.8) : 0,
      stickY: rm > 0 ? (ry / rm) * Math.pow(rm, 1.8) : 0,
      stickMag: rm,
      mouseX: this.mouseDX + (T ? T.lookX : 0), mouseY: this.mouseDY + (T ? T.lookY : 0),
      fire: rt > 0.35 || this.mouseL || !!(T && T.fire),
      ads: lt > 0.35 || this.mouseR || !!(T && T.ads),
      jump: this.btnPressed(BTN.A) || this.keyHit('Space') || !!(T && T.jump),
      crouch: this.btnPressed(BTN.B) || this.keyHit('KeyC') || this.keyHit('ControlLeft'),
      reload: this.btnPressed(BTN.X) || this.keyHit('KeyR') || !!(T && T.reload),
      sprintToggle: this.btnPressed(BTN.L3),
      sprintHold: this.key('ShiftLeft') || this.key('ShiftRight') || !!(T && T.full > 1.5 && !T.fire), // 指は輪の外まで たおすと ダッシュ
      swap: this.btnPressed(BTN.RB) || this.btnPressed(BTN.Y) || this.keyHit('KeyQ') || !!(T && T.swap),
      menu: this.btnPressed(BTN.START) || this.keyHit('Escape') || this.keyHit('KeyP'),
      fpsToggle: this.keyHit('F3') || this.keyHit('Backquote'),
    };
  }

  // メニューの操作
  readMenu() {
    const a = this.padAxes;
    const up = this.btnPressed(BTN.UP) || this.keyHit('ArrowUp') || this.keyHit('KeyW');
    const down = this.btnPressed(BTN.DOWN) || this.keyHit('ArrowDown') || this.keyHit('KeyS');
    const left = this.btnPressed(BTN.LEFT) || this.keyHit('ArrowLeft');
    const right = this.btnPressed(BTN.RIGHT) || this.keyHit('ArrowRight');
    // スティックでも上下（くり返しは main 側でまびく）
    return {
      up, down, left, right,
      stickY: a[1], stickX: a[0],
      ok: this.btnPressed(BTN.A) || this.keyHit('Enter'),
      back: this.btnPressed(BTN.B) || this.keyHit('Backspace'),
      menu: this.btnPressed(BTN.START) || this.keyHit('Escape'),
    };
  }

  // 振動：使える環境のときだけ。使えなければ何もしない
  rumble(strong, weak, ms) {
    const p = this.pad;
    if (!p) return;
    try {
      const act = p.vibrationActuator;
      if (act && typeof act.playEffect === 'function') {
        const r = act.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: strong, weakMagnitude: weak });
        if (r && r.catch) r.catch(() => {});
      } else if (p.hapticActuators && p.hapticActuators[0] && p.hapticActuators[0].pulse) {
        p.hapticActuators[0].pulse(Math.max(strong, weak), ms);
      }
    } catch (e) { /* 使えない */ }
  }
  canRumble() {
    const p = this.pad;
    return !!(p && ((p.vibrationActuator && p.vibrationActuator.playEffect) || (p.hapticActuators && p.hapticActuators.length)));
  }
}
