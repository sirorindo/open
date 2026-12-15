// ボタン割り当て表。操作(ボタン)→スキルID。キーマウ用は KEYBOARD 側に別枠。
// FF14のクロスホットバーと同じ:
//   L2を押しながら=L2セット / R2を押しながら=R2セット / 両方=LR / L2二回押し=WL / R2二回押し=WR
//   通常画面では、左にL2セット、右にR2セットが同時に見える(ボタンを押していない間は何も出ない)。
//   スロット8個の並び: [十字上, 十字右, 十字下, 十字左, △, ○, ×, □]
// 2026-12-15: 本人のスクショ(通常/L2+R2/L2二回押し)から、公式ジョブガイドのアイコンと
//   画像照合して確かに一致したものだけを入れた。読めなかったスロットは null(本人に確認中)。
//   WL(L2二回押し)のスクショはぼやけていて読めなかったので空。
export const GAMEPAD_SETS = {
  L2: [null, null, null, null, 'fang_and_claw', null, 'lance_barrage', 'heavens_thrust'],
  R2: [null, null, null, null, 'chaotic_spring', 'wheeling_thrust', 'true_thrust', 'spiral_blow'],
  LR: [null, null, null, null, 'coerthan_torment', null, 'doom_spike', 'sonic_thrust'],
  WL: [null, null, null, null, null, null, null, null],
  WR: [null, null, null, null, null, null, null, null],
};

// Gamepad API(標準配置)のボタン番号
export const PAD = {
  slots: [12, 15, 13, 14, 3, 1, 0, 2],  // 十字 上右下左 / △○×□
  L2: 6, R2: 7, L1: 4, R1: 5,
  doublePressMs: 300,                   // L2/R2の二回押し判定
  deadzone: 0.2,
};

// キーボード(代用): 数字1-8。何も押さない=defaultSet、Shift押しながら=L2、Rを押しながら=LR
export const KEYBOARD = {
  slotKeys: ['1', '2', '3', '4', '5', '6', '7', '8'],
  L2: 'Shift', LR: 'r', defaultSet: 'R2',
};
