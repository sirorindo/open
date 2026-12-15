// 竜騎士(Lv100)のスキル表。ここだけ直せば、仕組み(engine.js)はそのまま動く。
// 出典: 公式ジョブガイド(竜騎士・専用アクション、日本版/北米版、2026-12-15確認)。
//   名称・射程・リキャスト・コンボ順・位置指定・チャージ数・バフ付与はこれに合わせた。
// 公式に載っていない値は「仮」: 硬直(lock)、突進の止まる位置、先行入力の窓、走る速さ、
//   ナーストレンドの回数、雲蒸竜変がどのボタンに出るか、スターダイバーの動き。
export const COMMON = {
  gcd: 2.5,          // GCD(秒)。ジョブの速度(スキルスピード)で変わる。仮に 2.5 固定
  lock: 0.6,         // アビリティ硬直の標準(秒)  verified:false
  queueWindow: 0.5,  // GCD間際の先行入力の受付(秒) verified:false
  meleeRange: 3,     // 近接の射程(ヤルム、的の縁から) verified:false
  comboTimeout: 30,  // コンボが切れるまで(秒) verified:false
};

// type: 'gcd' | 'ogcd'
// chain: コンボの鎖に入るWS。from: 直前にこれらを使っていればコンボ成立
// pos: 'rear'|'flank' 位置指定(ポジショナル)
// range: 的の縁までの距離(ヤルム)。0=自分中心
export const SKILLS = {
  // ---- 単体コンボ GCD ----
  // トゥルースラストのボタンは、竜尾大車輪/竜牙竜爪の直後は雲蒸竜変に、竜眼中は竜眼雷電に変わる
// (公式: 雲蒸竜変・竜眼雷電はホットバー登録不可。本人談: 雲蒸竜変は桜華ルートでトゥルースラストのボタンに出る。竜牙竜爪ルートも同じかは未確認)
  true_thrust:   { name: 'トゥルースラスト', type: 'gcd', range: 3, chain: true, from: [], transforms: [{ afterCombo: ['wheeling_thrust', 'fang_and_claw'], to: 'drakesbane' }, { when: 'draconian_fire', to: 'raiden_thrust' }] },
  raiden_thrust: { name: '竜眼雷電', type: 'gcd', range: 3, chain: true, from: [], requires: 'draconian_fire', consume: 'draconian_fire', gauge: { firstmind: +1 } },
  spiral_blow:   { name: 'スパイラルブロウ', type: 'gcd', range: 3, chain: true, from: ['true_thrust', 'raiden_thrust'] },
  lance_barrage: { name: 'スラストラッシュ', type: 'gcd', range: 3, chain: true, from: ['true_thrust', 'raiden_thrust'] },
  chaotic_spring:{ name: '桜華繚乱', type: 'gcd', range: 3, chain: true, from: ['spiral_blow'], pos: 'rear' },
  heavens_thrust:{ name: 'ヘヴンスラスト', type: 'gcd', range: 3, chain: true, from: ['lance_barrage'] },
  wheeling_thrust:{ name: '竜尾大車輪', type: 'gcd', range: 3, chain: true, from: ['chaotic_spring'], pos: 'rear' },
  fang_and_claw: { name: '竜牙竜爪', type: 'gcd', range: 3, chain: true, from: ['heavens_thrust'], pos: 'flank' },
  drakesbane:    { name: '雲蒸竜変', type: 'gcd', range: 3, chain: true, from: ['wheeling_thrust', 'fang_and_claw'],
                    grants: [{ id: 'draconian_fire', dur: 30 }] },
  // 範囲コンボ(10m直線): ドゥームスパイク→ソニックスラスト→クルザントーメント(竜眼を付与)
  doom_spike:    { name: 'ドゥームスパイク', type: 'gcd', range: 10, chain: true, from: [], transforms: [{ when: 'draconian_fire', to: 'draconian_fury' }] },
  draconian_fury:{ name: '竜眼蒼穹', type: 'gcd', range: 10, chain: true, from: [], requires: 'draconian_fire', consume: 'draconian_fire', gauge: { firstmind: +1 } },
  sonic_thrust:  { name: 'ソニックスラスト', type: 'gcd', range: 10, chain: true, from: ['doom_spike', 'draconian_fury'] },
  coerthan_torment:{ name: 'クルザントーメント', type: 'gcd', range: 10, chain: true, from: ['sonic_thrust'], grants: [{ id: 'draconian_fire', dur: 30 }] },
  piercing_talon:{ name: 'ピアシングタロン', type: 'gcd', range: 20 },   // 射程 verified:false

  // ---- アビリティ ----
  lance_charge:  { name: 'ランスチャージ', type: 'ogcd', cd: 60, range: 0, grants: [{ id: 'lance_charge', dur: 20 }] },
  battle_litany: { name: 'バトルリタニー', type: 'ogcd', cd: 120, range: 0, grants: [{ id: 'battle_litany', dur: 20 }] },
  life_surge:    { name: 'ライフサージ', type: 'ogcd', cd: 40, charges: 2, range: 0, grants: [{ id: 'life_surge', dur: 5 }] },
  geirskogul:    { name: 'ゲイルスコグル', type: 'ogcd', cd: 60, range: 15,
                    grants: [{ id: 'life_of_dragon', dur: 20 }, { id: 'nastrond_ready', dur: 20, stacks: 3 }] },
  nastrond:      { name: 'ナーストレンド', type: 'ogcd', cd: 2, range: 15, requires: 'nastrond_ready', consume: 'nastrond_ready' },
  high_jump:     { name: 'ハイジャンプ', type: 'ogcd', cd: 30, range: 20, lock: 0.8, dash: 'there_and_back',
                    grants: [{ id: 'dive_ready', dur: 15 }] },
  mirage_dive:   { name: 'ミラージュダイブ', type: 'ogcd', cd: 1, range: 20, requires: 'dive_ready', consume: 'dive_ready' },
  dragonfire_dive:{ name: 'ドラゴンダイブ', type: 'ogcd', cd: 120, range: 20, lock: 0.8, dash: 'to_edge', grants: [{ id: 'dragons_flight', dur: 30 }] },
  stardiver:     { name: 'スターダイバー', type: 'ogcd', cd: 30, range: 20, lock: 1.3, dash: 'there_and_back', requires: 'life_of_dragon', grants: [{ id: 'starcross_ready', dur: 20 }] },
  starcross:     { name: 'スタークロッサー', type: 'ogcd', cd: 1, range: 20, requires: 'starcross_ready', consume: 'starcross_ready' },
  rise_of_dragon:{ name: 'ドラゴンライズ', type: 'ogcd', cd: 1, range: 20, requires: 'dragons_flight', consume: 'dragons_flight' },
  wyrmwind_thrust:{ name: '天竜点睛', type: 'ogcd', cd: 10, range: 15, needGauge: { firstmind: 2 }, gauge: { firstmind: -2 } },
  elusive_jump:  { name: 'イルーシブジャンプ', type: 'ogcd', cd: 30, range: 0, lock: 0.8, dash: 'back15' },
  winged_glide:  { name: 'ウィンググライド', type: 'ogcd', cd: 60, charges: 2, range: 20, lock: 0.8, dash: 'to_edge' },   // 公式: 60秒・2チャージ・射程20・対象の目前へ移動
  feint:         { name: '牽制', type: 'ogcd', cd: 90, range: 10 },   // ロールアクション。リキャスト・射程は仮
  winged_glide:  { name: 'ウィンググライド', type: 'ogcd', cd: 60, charges: 2, range: 20, lock: 0.8, dash: 'to_edge' },   // 公式: 60秒・2チャージ・射程20・対象の目前へ移動(硬直は仮)
  feint:         { name: '牽制', type: 'ogcd', cd: 90, range: 10 },   // ロールアクション。リキャスト・射程は仮
  sprint:        { name: 'スプリント', type: 'ogcd', cd: 60, range: 0, grants: [{ id: 'sprint', dur: 10 }] },
};

// バフ/状態の表示名と、画面に出すか
export const BUFFS = {
  draconian_fire: { name: '竜眼', show: true },
  lance_charge: { name: 'ランスチャージ', show: true },
  battle_litany: { name: 'バトルリタニー', show: true },
  life_surge: { name: 'ライフサージ', show: true },
  life_of_dragon: { name: '紅の竜血', show: true },
  nastrond_ready: { name: 'ナーストレンド可', show: true },
  dive_ready: { name: 'ミラージュ可', show: true },
  sprint: { name: 'スプリント', show: true },
  dragons_flight: { name: 'ドラゴンライズ可', show: true },
  starcross_ready: { name: 'スタークロッサー可', show: true },
};

// ゲージ(表の項目)
export const GAUGE = { firstmind: { name: '天竜眼', max: 2 } };

// 移動
export const MOVE = { runSpeed: 6, sprintSpeed: 7.8 };  // verified:false
