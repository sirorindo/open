// CPU のアイテムの使いどき。Phase 2 で画面につなぐまでは、Race の items を指定したときだけ動く
import { wrapPi } from './track.js';
// 返り値：null＝まだ使わない、'front'／'back'＝使う向き
export function thinkItem(b, k, w, dt) {
  if (!k.item) { b.hold = 0; return null; }
  if (!b.hold) b.hold = (.8 + b.rnd() * 1.6) * b.lv.itemWait; // 取ってすぐには使わない
  b.hold = Math.max(.001, b.hold - dt); b.kept = (b.item === k.item ? b.kept || 0 : 0) + dt; b.item = k.item;
  if (b.hold > .001 || k.spin > 0 || k.respawn > 0) return null;
  const others = w.karts.filter(q => q !== k && !q.finish && !(q.respawn > 0)), gap = q => q.dist - k.dist, late = b.kept > 9, bent = Math.abs(w.T.curv[k.i]);
  const aim = (q, h) => Math.abs(wrapPi(Math.atan2(q.x - k.x, q.z - k.z) - h)) < .12;
  const danger = w.shots.some(s => s.by !== k && (s.x - k.x) ** 2 + (s.z - k.z) ** 2 < 22 ** 2);
  switch (k.item) {
    case 'turbo': case 'triple': if (k.grounded && k.boost <= 0 && !k.held && bent < .012) { b.hold = .7; return 'front'; } return null;
    case 'bomb': if (others.some(q => gap(q) > 4 && gap(q) < 60 && aim(q, k.h))) return 'front'; if (others.some(q => gap(q) < -4 && gap(q) > -30 && aim(q, k.h + Math.PI))) return 'back'; return late ? 'front' : null;
    case 'rocket': return others.some(q => gap(q) > 6 && gap(q) < 160) || late ? 'front' : null;
    case 'wave': return others.some(q => (q.x - k.x) ** 2 + (q.z - k.z) ** 2 < 10 ** 2) || danger || late ? 'front' : null;
    case 'slime': return k.grounded && (others.some(q => gap(q) < -5 && gap(q) > -45) || late) ? 'front' : null;
    case 'shield': return danger || late ? 'front' : null;
    default: return 'front';
  }
}
