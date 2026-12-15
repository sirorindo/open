// 練習ツールの中身(時間・硬直・GCD・射程・コンボ・位置)。画面にも入力にも依存しない。
// 時間はすべて「秒」で、呼ぶ側が now を渡す(テストしやすくするため)。
import { COMMON, SKILLS, MOVE, GAUGE } from './data.js';

export class Sim {
  constructor(opts = {}) {
    this.skills = opts.skills || SKILLS;
    this.common = opts.common || COMMON;
    this.enemy = Object.assign({ x: 0, z: 0, r: 0.5, facing: 0 }, opts.enemy); // facing: 0 = +z 向き
    this.settings = Object.assign({ pingMs: 0, arenaR: 20 }, opts.settings);
    this.log = []; this.onLog = opts.onLog || (() => {});
    this.reset();
  }
  reset() {
    this.now = 0;
    this.player = { x: 0, z: 5, facing: Math.PI };   // 的の南側(+z)に立って的を向く
    this.gcdReadyAt = 0; this.lockUntil = 0; this.moveLockUntil = 0;
    this.cds = {}; this.buffs = {}; this.gauge = { firstmind: 0 };
    this.combo = { last: null, until: 0 }; this.queued = null;
    this.combatStart = null; this.lastGcdAt = null;
    this.stats = { gcdCount: 0, gcdLateTotal: 0, gcdLateMax: 0, posOk: 0, posNg: 0, comboBreaks: 0, actions: 0 };
    this.log.length = 0;
  }
  say(msg, kind = 'info') { const e = { t: this.now, msg, kind }; this.log.push(e); this.onLog(e); }

  // --- 位置 ---
  distToEdge() {   // 自分から的の縁までの距離
    const dx = this.player.x - this.enemy.x, dz = this.player.z - this.enemy.z;
    return Math.max(0, Math.hypot(dx, dz) - this.enemy.r);
  }
  positional() {   // 的の向きから見た自分の位置: 'front'|'flank'|'rear'
    const dx = this.player.x - this.enemy.x, dz = this.player.z - this.enemy.z;
    const fx = Math.sin(this.enemy.facing), fz = Math.cos(this.enemy.facing);
    const d = Math.hypot(dx, dz) || 1;
    const cos = (dx * fx + dz * fz) / d;               // 1=真正面, -1=真後ろ
    const ang = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
    return ang > 135 ? 'rear' : ang >= 45 ? 'flank' : 'front';
  }

  // --- バフ・クールダウン ---
  buff(id) { const b = this.buffs[id]; return b && b.until > this.now ? b : null; }
  cd(id) {
    const s = this.skills[id]; if (!s.cd) return { stacks: 1, max: 1, nextAt: 0 };
    const c = this.cds[id] || (this.cds[id] = { stacks: s.charges || 1, max: s.charges || 1, nextAt: 0 });
    while (c.stacks < c.max && c.nextAt <= this.now) { c.stacks++; c.nextAt = c.stacks < c.max ? c.nextAt + s.cd : 0; }
    return c;
  }
  cdRemain(id) { const c = this.cd(id); return c.stacks > 0 ? 0 : Math.max(0, c.nextAt - this.now); }

  // その場で使えない理由。使えれば null(待てば使える物は wait を返す)
  blocker(id) {
    const s = this.skills[id];
    if (s.requires && !this.buff(s.requires)) return { fatal: true, msg: `${s.name}: 今は使えない` };
    if (s.needGauge) for (const k in s.needGauge) if ((this.gauge[k] || 0) < s.needGauge[k]) return { fatal: true, msg: `${s.name}: ${GAUGE[k].name}が足りない` };
    if (s.range > 0 && this.distToEdge() > s.range) return { fatal: true, msg: `${s.name}: 遠すぎる`, range: true };
    return null;
  }
  readyAt(id) {   // いつ使えるか(秒)
    const s = this.skills[id];
    let t = this.lockUntil;
    if (s.type === 'gcd') t = Math.max(t, this.gcdReadyAt);
    t = Math.max(t, this.now + this.cdRemain(id));
    return t;
  }

  // --- 入力 ---
  resolve(id) {
    const s = this.skills[id]; if (!s || !s.transforms) return id;
    for (const tr of s.transforms) {
      if (tr.when && this.buff(tr.when)) return tr.to;
      if (tr.afterCombo && this.combo.last && tr.afterCombo.includes(this.combo.last) && this.now < this.combo.until) return tr.to;
    }
    return id;
  }
  press(id) {
    id = this.resolve(id);
    const s = this.skills[id]; if (!s) return { ok: false };
    const b = this.blocker(id);
    if (b) { if (b.range) this.stats.rangeFails = (this.stats.rangeFails || 0) + 1; this.say(b.msg, 'bad'); return { ok: false, reason: b.msg }; }
    const at = this.readyAt(id), wait = at - this.now;
    if (wait <= 1e-9) return this.exec(id);
    // まだ使えない: 先行入力(キュー)できるか
    const lockWait = this.lockUntil - this.now;
    const win = this.common.queueWindow;
    const gcdWait = s.type === 'gcd' ? this.gcdReadyAt - this.now : 0;
    const cdWait = this.cdRemain(id);
    const ok = (s.type === 'gcd' ? gcdWait <= win : true) && cdWait <= win;
    if (!ok) { this.say(`${s.name}: ${cdWait > win ? 'リキャスト中' : 'GCD中'}`, 'dim'); return { ok: false, reason: 'wait' }; }
    this.queued = id; return { ok: true, queued: true };
  }
  tick(now) {
    this.now = now;
    if (this.queued) {
      const id = this.resolve(this.queued);
      if (this.readyAt(id) <= now + 1e-9) {
        this.queued = null;
        const b = this.blocker(id);
        if (b) this.say(b.msg, 'bad'); else this.exec(id);
      }
    }
  }

  exec(id) {
    const s = this.skills[id], t = this.now, c = this.common;
    const wasInCombat = this.combatStart !== null;
    if (!wasInCombat) this.combatStart = t;
    this.stats.actions++;
    // 使用
    let note = '';
    if (s.type === 'gcd') {
      // GCD遅れ: GCDが回るはずの時刻より後に使った分
      if (this.lastGcdAt !== null) {
        const late = Math.max(0, t - this.gcdReadyAt);
        this.stats.gcdLateTotal += late; this.stats.gcdLateMax = Math.max(this.stats.gcdLateMax, late);
        if (late > 0.05) note += ` [GCD +${late.toFixed(2)}s遅れ]`;
      }
      this.stats.gcdCount++; this.lastGcdAt = t;
      this.gcdReadyAt = t + c.gcd;
    } else {
      const cdm = this.cd(id);
      if (s.cd) { if (cdm.stacks === cdm.max) cdm.nextAt = t + s.cd; cdm.stacks--; }
      // 硬直でGCDが遅れる失敗を表示
      const finish = t + (s.lock || c.lock) + this.settings.pingMs / 1000;
      if (this.gcdReadyAt > t && finish > this.gcdReadyAt + 0.005) note += ` [硬直でGCDが${(finish - this.gcdReadyAt).toFixed(2)}s遅れる]`;
    }
    this.lockUntil = t + (s.lock || c.lock) + this.settings.pingMs / 1000;
    // コンボ
    let comboOk = true;
    if (s.chain) {
      if (s.from.length === 0) { this.combo = { last: id, until: t + c.comboTimeout }; }
      else if (this.combo.last && s.from.includes(this.combo.last) && t < this.combo.until) this.combo = { last: id, until: t + c.comboTimeout };
      else { comboOk = false; this.combo = { last: null, until: 0 }; this.stats.comboBreaks++; note += ' [コンボ切れ]'; }
    }
    // 位置指定
    let posTxt = '';
    if (s.pos && comboOk) {
      const p = this.positional();
      if (p === s.pos) { this.stats.posOk++; posTxt = ` 位置OK(${s.pos === 'rear' ? '背面' : '側面'})`; }
      else { this.stats.posNg++; posTxt = ` 位置ミス(いま${{ front: '正面', flank: '側面', rear: '背面' }[p]}/必要${s.pos === 'rear' ? '背面' : '側面'})`; }
    }
    // ライフサージ消費(次のWS)
    if (s.type === 'gcd' && s.chain !== undefined && this.buff('life_surge')) { delete this.buffs.life_surge; note += ' [ライフサージ消費]'; }
    // バフ・ゲージ
    if (s.consume) { const b = this.buff(s.consume); if (b) { if (b.stacks > 1) b.stacks--; else delete this.buffs[s.consume]; } }
    for (const g of s.grants || []) this.buffs[g.id] = { until: t + g.dur, stacks: g.stacks || 1 };
    if (s.gauge) for (const k in s.gauge) this.gauge[k] = Math.max(0, Math.min(GAUGE[k].max, (this.gauge[k] || 0) + s.gauge[k]));
    // 移動(突進)
    if (s.dash) this.dash(s);
    this.say(`${s.name}${posTxt}${note}`, (posTxt.includes('ミス') || note.includes('切れ') || note.includes('遅れ')) ? 'warn' : 'ok');
    return { ok: true, id };
  }

  dash(s) {
    const p = this.player, e = this.enemy;
    if (s.dash === 'to_edge') {
      const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1;
      const stop = e.r + 1.0;      // 縁で止まる(少し手前)  verified:false
      p.x = e.x + dx / d * stop; p.z = e.z + dz / d * stop; p.facing = Math.atan2(-dx, -dz);
    } else if (s.dash === 'back15') {
      p.x -= Math.sin(p.facing) * 15; p.z -= Math.cos(p.facing) * 15; this.clamp();
    }                                 // there_and_back: 元の位置に戻る(位置は変わらない)
    this.moveLockUntil = this.now + (s.lock || this.common.lock);
  }
  clamp() {
    const p = this.player, R = this.settings.arenaR, d = Math.hypot(p.x, p.z);
    if (d > R) { p.x *= R / d; p.z *= R / d; }
  }
  // 移動: (mx,mz)は向きの単位ベクトル(0〜1)
  move(mx, mz, dt) {
    if (this.now < this.moveLockUntil) return;
    const m = Math.hypot(mx, mz); if (m < 0.01) return;
    const sp = (this.buff('sprint') ? MOVE.sprintSpeed : MOVE.runSpeed) * Math.min(1, m);
    this.player.x += mx / m * sp * dt; this.player.z += mz / m * sp * dt;
    this.player.facing = Math.atan2(mx, mz); this.clamp();
  }
  faceEnemy() { const dx = this.enemy.x - this.player.x, dz = this.enemy.z - this.player.z; this.player.facing = Math.atan2(dx, dz); }
}
