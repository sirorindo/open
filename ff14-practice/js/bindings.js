// ボタン割り当て表。操作(ボタン)→スキルID。キーマウ用は keyboard 側に別枠。
// 置き方は FF14 のクロスホットバーと同じ:
//   set 'base'=通常 / 'L2' / 'R2' / 'LR'(L2とR2を同時) / 'WL'(L2二回押し) / 'WR'(R2二回押し)
//   スロット8個の並び: [十字上, 十字右, 十字下, 十字左, △, ○, ×, □]
// ※ 今は仮の割り当て。本人の実配置を書き出してもらってから差し替える。
export const GAMEPAD_SETS = {
  base: ['true_thrust', 'spiral_blow', 'lance_barrage', 'chaotic_spring', 'heavens_thrust', 'fang_and_claw', 'wheeling_thrust', null],
  L2:   ['lance_charge', 'battle_litany', 'life_surge', 'geirskogul', 'nastrond', 'high_jump', 'mirage_dive', 'dragonfire_dive'],
  R2:   ['stardiver', 'wyrmwind_thrust', 'piercing_talon', 'sprint', 'elusive_jump', 'rise_of_dragon', 'starcross', 'doom_spike'],
  LR:   ['sonic_thrust', 'coerthan_torment', null, null, null, null, null, null],
  WL:   [null, null, null, null, null, null, null, null],
  WR:   [null, null, null, null, null, null, null, null],
};

// Gamepad API(標準配置)のボタン番号
export const PAD = {
  slots: [12, 15, 13, 14, 3, 1, 0, 2],  // 十字 上右下左 / △○×□
  L2: 6, R2: 7, L1: 4, R1: 5,
  doublePressMs: 300,                   // L2/R2の二回押し判定
  deadzone: 0.2,
};

// キーボード(代用): 数字1-8=通常、Shift押しながら=L2、Rを押しながら=R2
export const KEYBOARD = {
  slotKeys: ['1', '2', '3', '4', '5', '6', '7', '8'],
  L2: 'Shift', R2: 'r',
};
