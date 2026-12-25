// 強さ「おまかせ」：1レースごとに、相手の速さを勝ち負けに合わせて少しずつ変える
export const AUTO = { min: .70, max: .97, start: .80 };
// rank＝着順、count＝人数、lead＝1位のとき2位につけた差（秒）、behind＝1位との差（秒）
export function adjust(mul, { rank, count, lead = 0, behind = 0 }) {
  const m = mul >= AUTO.min && mul <= AUTO.max ? mul : AUTO.start, mid = Math.ceil(count * .375), low = Math.ceil(count * .625);
  const d = rank === 1 ? (lead > 10 ? .05 : lead > 3 ? .03 : .015) : rank <= mid ? 0 : behind > 10 ? -.06 : rank <= low ? -.015 : -.03;
  return Math.round(Math.max(AUTO.min, Math.min(AUTO.max, m + d)) * 1000) / 1000;
}
// ゴールせずにやめたとき。1周は走っていて、下のほうの順位なら、少しだけ弱くする
export const gaveUp = (mul, { rank, count, laps }) => laps >= 1 && rank > Math.ceil(count * .625) ? adjust(mul, { rank: count, count, behind: 0 }) : mul;
