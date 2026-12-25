// 傾き操作。重力の向きから「画面の右がどれだけ下がったか」を求め、ハンドルの角度にする。
// beta・gamma をそのまま使わないので、寝かせて持っても立てて持っても急に飛ばない。
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const FULL = { weak: 30, normal: 21, strong: 14 }; // いっぱいに曲がる角度（度）
const granted = v => /granted|true/.test(JSON.stringify(v) || '');

// 画面の回転（0・90・180・270）を考えて、重力を画面の左右・上下・奥行きに直す
export function tiltAngle(beta, gamma, screenAngle = 0) {
  const b = beta * RAD, g = gamma * RAD, a = screenAngle * RAD, x = Math.cos(b) * Math.sin(g), y = -Math.sin(b), z = -Math.cos(b) * Math.cos(g);
  const sx = x * Math.cos(a) - y * Math.sin(a), sy = x * Math.sin(a) + y * Math.cos(a);
  return Math.atan2(sx, Math.hypot(sy, z * .5) + 1e-6) / RAD; // 右が下がると＋
}
export const steerOf = (ang, full, dead = 1.5) => { const m = Math.max(0, Math.abs(ang) - dead) / (full - dead); return Math.sign(ang) * Math.min(1, m) ** 1.15; };
const screenAngle = () => typeof window.orientation === 'number' ? window.orientation : screen.orientation?.angle || 0;

export class Tilt {
  constructor() {
    this.ang = 0; this.slow = 0; this.zero = 0; this.at = -1e9; this.on = false; this.asking = false; this.full = FULL.normal; this.flip = false; this.perm = null; this.permState = null;
    this.h = e => { if (e.beta === null || e.gamma === null) return; const n = performance.now(), dt = Math.min(.2, (n - this.at) / 1000), a = tiltAngle(e.beta, e.gamma, screenAngle()) * (this.flip ? -1 : 1), first = n - this.at > 1500; this.at = n;
      this.ang = first ? a : this.ang + (a - this.ang) * (1 - Math.exp(-dt / .045)); this.slow = first ? a : this.slow + (a - this.slow) * (1 - Math.exp(-dt / .35)); };
    // claude.ai のページの中では、先にページとしての許可が要る。ほかの置き場所では何もしない
    this.ready = (async () => { try { this.perm = await window.claude?.use?.('permissions') || null; this.permState = await this.perm?.state?.('motion'); } catch { } })();
  }
  get live() { return this.on && performance.now() - this.at < 1500; }
  get blocked() { return /unavailable/.test(JSON.stringify(this.permState) || ''); }
  // かならず指やクリックの中から呼ぶ（iPad の決まり）。返すのは ok / denied / again / none
  async start(ask = false) {
    if (this.live) return 'ok';
    if (ask && this.perm && !granted(this.permState)) { if (this.blocked) return 'none'; try { sessionStorage.setItem('tiltAsk', '1'); } catch { } try { const r = await this.perm.request(['motion']); this.permState = await this.perm.state?.('motion') ?? r; if (!granted(r) && !granted(this.permState)) { return this.blocked ? 'none' : 'denied'; } } catch { return 'none'; } finally { try { sessionStorage.removeItem('tiltAsk'); } catch { } } }
    const E = window.DeviceOrientationEvent, M = window.DeviceMotionEvent; if (!E) return 'none';
    const f = E.requestPermission ? E : M?.requestPermission ? M : null; if (f) try { this.asking = true; if (await f.requestPermission() !== 'granted') return 'denied'; } catch (e) { return e?.name === 'NotAllowedError' && !this.blocked ? 'again' : 'none'; } finally { this.asking = false; }
    if (!this.on) { this.on = true; addEventListener('deviceorientation', this.h); }
    for (let i = 0; i < 14 && !this.live; i++) await new Promise(r => setTimeout(r, 100)); return this.live ? 'ok' : 'none';
  }
  stop() { this.on = false; removeEventListener('deviceorientation', this.h); }
  calibrate() { this.zero = clamp(this.slow, -8, 8); } // いまの持ち方を「まっすぐ」とする。待っている間に大きく傾けていても、ずれは8度まで
  get steer() { return this.live ? steerOf(this.ang - this.zero, this.full) : 0; }
}
