// ボタン割り当て表。操作(ボタン)→スキルID。キーマウ用は KEYBOARD 側に別枠。
// FF14のクロスホットバーと同じ:
//   L2を押しながら=L2セット / R2を押しながら=R2セット / 両方=LR / L2二回押し=WL / R2二回押し=WR
//   通常画面では、左にL2セット、右にR2セットが同時に見える(ボタンを押していない間は何も出ない)。
//   スロット8個の並び: [十字上, 十字右, 十字下, 十字左, △, ○, ×, □]
// 2026-12-15: 本人のスクショ(通常/L2+R2/L2二回押し)から、公式ジョブガイドのアイコンと
//   画像照合(類似度0.66以上、2位との差が大きい)で決めた。(本人確認済み: 12-15 夜に全スロット答え合わせ。R2右は天竜点睛。本人が一度「竜眼雷電」と答えたが、公式で竜眼雷電は登録不可・画像照合も天竜点睛0.66で本人も誤りと認めた)。ライフサージ・スターダイバー・ウィンググライドは
//   重なった数字や×印のため類似度がやや低い(0.66〜0.74)が、他の候補は0.5以下。
//   WL(L2二回押し)のスクショはぼやけていて読めなかったので空。
export const GAMEPAD_SETS = {
  L2: ['battle_litany', 'life_surge', 'mirage_dive', null /* アイテム(x1484) */, 'fang_and_claw', 'high_jump', 'lance_barrage', 'heavens_thrust'],
  R2: ['lance_charge', 'wyrmwind_thrust', 'geirskogul', 'piercing_talon', 'chaotic_spring', 'wheeling_thrust', 'true_thrust', 'spiral_blow'],
  LR: ['dragonfire_dive', 'feint', null, 'stardiver', 'coerthan_torment', 'winged_glide', 'doom_spike', 'sonic_thrust'],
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
