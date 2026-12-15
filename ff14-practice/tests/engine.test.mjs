import { Sim } from '../js/engine.js';
import assert from 'node:assert/strict';
const mk = (o) => new Sim(Object.assign({ settings: { pingMs: 0 } }, o));
const near = (s) => { s.player.x = 0; s.player.z = -2; s.player.facing = 0; };  // 的の北側(=+z向きの的の背後)

// 1. GCDは2.5秒ごと。早押しは先行入力(0.5秒以内)だけ通る
{ const s = mk(); near(s); s.tick(0); assert.ok(s.press('true_thrust').ok);
  s.tick(1.0); assert.equal(s.press('spiral_blow').ok, false);          // 1.5秒前→受け付けない
  s.tick(2.2); assert.equal(s.press('spiral_blow').queued, true);       // 0.3秒前→先行入力
  s.tick(2.5); assert.equal(s.stats.gcdCount, 2); assert.ok(Math.abs(s.gcdReadyAt - 5.0) < 1e-9); }

// 2. 硬直でGCDが遅れる: GCD1.0後にハイジャンプ(硬直0.8)、さらに1.8後に連続でアビリティ→GCDが遅れる
{ const s = mk(); near(s); s.tick(0); s.press('true_thrust');
  s.tick(0.6); s.press('lance_charge');               // 0.6〜1.2硬直
  s.tick(1.2); s.press('battle_litany');              // 1.2〜1.8
  s.tick(1.8); s.press('life_surge');                 // 1.8〜2.4
  s.tick(2.4); s.press('geirskogul');                 // 2.4〜3.0 → GCD(2.5)を0.5遅らせる
  s.tick(3.0); s.press('spiral_blow'); assert.ok(Math.abs(s.stats.gcdLateTotal - 0.5) < 1e-6, s.stats.gcdLateTotal); }

// 3. 通信遅延: 硬直が伸びる
{ const s = mk({ settings: { pingMs: 100 } }); near(s); s.tick(0); s.press('lance_charge'); assert.ok(Math.abs(s.lockUntil - 0.7) < 1e-9); }

// 4. 射程: 遠いと使えない(リキャスト消費なし)、縁まで測る
{ const s = mk(); s.tick(0); s.player.z = 3.6; assert.equal(s.press('true_thrust').ok, false);   // 縁まで3.1
  s.player.z = 3.5; assert.ok(s.press('true_thrust').ok);                                        // 縁まで3.0 → OK
  s.tick(1); assert.equal(s.press('piercing_talon').ok, false); }                                // GCD中

// 5. コンボ: 正しい順なら成立、順を間違えると切れる
{ const s = mk(); near(s); let t = 0; const go = (id) => { s.tick(t); const r = s.press(id); t += 2.5; return r; };
  go('true_thrust'); go('spiral_blow'); go('chaotic_spring'); assert.equal(s.stats.comboBreaks, 0);
  go('fang_and_claw'); assert.equal(s.stats.comboBreaks, 1); }

// 6. 位置: 的は+z向き。z=-2(的の背後)=背面、x=2=側面
{ const s = mk(); near(s); assert.equal(s.positional(), 'rear'); s.player.x = 2; s.player.z = 0; assert.equal(s.positional(), 'flank'); s.player.x = 0; s.player.z = 2; assert.equal(s.positional(), 'front'); }

// 7. 竜牙竜爪は側面、竜尾大車輪は背面
{ const s = mk(); s.player.x = 2; s.player.z = 0; s.tick(0); s.press('true_thrust'); s.tick(2.5); s.press('lance_barrage'); s.tick(5); s.press('heavens_thrust'); s.tick(7.5);
  s.press('fang_and_claw'); assert.equal(s.stats.posOk, 1); }
// 竜眼: 雲蒸竜変のあと、トゥルースラストが竜眼雷電に変わり天竜眼+1
{ const s = mk(); near(s); let t = 0; const go = (id) => { s.tick(t); const r = s.press(id); t += 2.5; return r; };
  for (const id of ['true_thrust','spiral_blow','chaotic_spring','wheeling_thrust']) go(id);
  assert.equal(s.resolve('true_thrust'), 'drakesbane'); go('true_thrust'); assert.equal(s.combo.last, 'drakesbane');
  assert.equal(s.resolve('true_thrust'), 'raiden_thrust'); go('true_thrust'); assert.equal(s.gauge.firstmind, 1); assert.equal(s.stats.comboBreaks, 0); }
// ライフサージは2チャージ
{ const s = mk(); near(s); s.tick(0); assert.ok(s.press('life_surge').ok); s.tick(1.3); assert.ok(s.press('life_surge').ok); s.tick(2.6); assert.equal(s.press('life_surge').ok, false); }

// 8. ハイジャンプ→ミラージュ可。ゲイル→ナーストレンド3回。ドラゴンダイブは縁で止まる
{ const s = mk(); near(s); s.tick(0); s.press('high_jump'); s.tick(1); assert.ok(s.press('mirage_dive').ok); s.tick(2); assert.equal(s.press('mirage_dive').ok, false);
  s.tick(3); s.press('geirskogul'); s.tick(4); assert.ok(s.press("nastrond").ok); s.tick(4.5); assert.equal(s.press("nastrond").ok, false); s.tick(14.5); assert.ok(s.press("nastrond").ok);
  s.tick(60); s.player.x = 0; s.player.z = 12; s.tick(61); s.press('dragonfire_dive'); assert.ok(s.distToEdge() < 1.01); }

// 9. 連続ライフサージ: チャージ2のとき連続で使える
// 範囲コンボ: ドゥームスパイク→ソニック→クルザン→竜眼蒼穹(天竜眼+1)
{ const s = mk(); near(s); let t = 0; const go = (id) => { s.tick(t); const r = s.press(id); t += 2.5; return r; };
  go('doom_spike'); go('sonic_thrust'); go('coerthan_torment'); assert.equal(s.stats.comboBreaks, 0); assert.equal(s.resolve('doom_spike'), 'draconian_fury'); go('doom_spike'); assert.equal(s.gauge.firstmind, 1); }
console.log('engine tests: ok');
