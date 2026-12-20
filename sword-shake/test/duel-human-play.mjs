// 人をまねたテストプレイ(マウス版): 本物に近い動かし方で「狙って斬る」「見て受ける」をやり、結果を数える
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const mode = process.argv[2] || 'A';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 900, height: 600 } });
const v = await ctx.newPage(); const errs=[]; v.on('pageerror', e=>errs.push(''+e));
await v.goto('http://localhost:8080/own/viewer.html?duel&mouse&debug');
await v.waitForTimeout(1500);
await v.evaluate(() => { window.__ev=[]; const P=window.__players['1']; const prev=P.fx.onSlash; P.fx.onSlash=(e)=>{ window.__ev.push({axis:e.axis,lvl:e.level,om:+e.omega.toFixed(1),t:performance.now()|0}); prev(e); }; });
const info = () => v.evaluate(() => window.__duel.info);
const guide = () => v.evaluate(() => (document.getElementById('duel-guide')||{}).textContent||'');
const rnd = (a,c)=>a+Math.random()*(c-a);
let mx=450,my=300;
// 人の手の動き: 最小ジャーク曲線 + 手ぶれ。ms は動かす時間
async function mv(tx,ty,ms){ const sx=mx,sy=my; const n=Math.max(2,Math.round(ms/16)); const t0=Date.now();
  for(let i=1;i<=n;i++){ const u=i/n, e=10*u**3-15*u**4+6*u**5; const x=sx+(tx-sx)*e+rnd(-1.5,1.5), y=sy+(ty-sy)*e+rnd(-1.5,1.5); await v.mouse.move(x,y); mx=x;my=y; const w=16-(Date.now()-t0-i*16); if(w>0) await v.waitForTimeout(w);} mx=tx;my=ty; }
// 狙って斬る: 軸 h=左右 v=上下。人は「ふりかぶる→ふる→ゆっくりもどす」
async function swing(axis){ const A=rnd(110,170); const dx=axis==='h'?A:0, dy=axis==='v'?A:0; const sgn=Math.random()<.5?-1:1;
  await mv(450-sgn*dx*0.5,300-sgn*dy*0.5,rnd(250,350)); await v.waitForTimeout(rnd(60,140));
  await mv(450+sgn*dx*0.5+ (axis==='h'?0:0),300+sgn*dy*0.5,rnd(110,170));          // ふる
  await mv(450,300,rnd(450,650)); }                                                   // もどす
if (mode==='A') {
  // 狙った向き(h/v)が、読みとられた向きと合うか。1振りで何回出るか。
  const rows=[];
  for(let i=0;i<24;i++){ const axis=i%2? 'h':'v'; await v.evaluate(()=>{window.__ev.length=0}); await swing(axis); await v.waitForTimeout(500);
    const ev=await v.evaluate(()=>window.__ev.slice()); rows.push({axis, fired:ev.length, got:ev.map(e=>e.axis+':'+e.lvl+'('+e.om+')').join(' ')}); }
  const ok=rows.filter(r=>r.fired>=1 && r.got.split(' ')[0].startsWith(r.axis)).length, one=rows.filter(r=>r.fired===1).length, none=rows.filter(r=>r.fired===0).length, multi=rows.filter(r=>r.fired>1).length;
  console.log(`A: 24回ふった。最初の1発が狙いの向きと一致 ${ok}/24 ／ ちょうど1発 ${one} ／ 0発 ${none} ／ 2発以上 ${multi}`);
  console.log(rows.map(r=>r.axis+'→'+(r.got||'なし')).join('\n'));
}
if (mode==='B') {
  // ふつうに遊ぶ人: 構えゲージの「いま！」を見て受ける。はじき返しが何割できるか。
  const t00=Date.now(); await v.evaluate(()=>{ window.__msgs=[]; const el=document.getElementById('g-msg'); new MutationObserver(()=>window.__msgs.push(el.textContent)).observe(el,{childList:true,characterData:true,subtree:true}); });
  let lastPhase='', stages=0; const tl=[]; const impacts=[];
  while(Date.now()-t00<120000){
    const i=await info(); if(!i||i.hearts<=0){ tl.push('ゲームオーバー'); break; } stages=Math.max(stages,i.stage);
    if(i.phase!==lastPhase){ lastPhase=i.phase; }
    if(i.phase==='windup'){ const t1=Date.now(); while(!/いま！/.test(await guide()) && Date.now()-t1<3000 && (await info()).phase==='windup') await v.waitForTimeout(30);
      await v.waitForTimeout(rnd(180,330)); await mv(880,300,rnd(120,200)); while((await info()).phase==='windup') await v.waitForTimeout(30); await v.waitForTimeout(350); impacts.push(JSON.stringify((await info()).lastImpact)); await mv(450,300,350); }
    else if(i.phase==='idle'||i.phase==='stun'){ await v.waitForTimeout(rnd(150,350)); await swing(i.spot); }
    else await v.waitForTimeout(60);
  }
  const msgs=await v.evaluate(()=>window.__msgs); const cnt=(re)=>msgs.filter(m=>re.test(m)).length;
  console.log(`B: ${((Date.now()-t00)/1000).toFixed(0)}秒。てきの攻撃への対応: はじき返し ${cnt(/はじき返した/)} ／ ふつうのガード ${cnt(/ガード！/)} ／ ガードくずれ ${cnt(/くずれた/)} ／ くらった ${cnt(/いたっ/)} ／ 練習のミス ${cnt(/ざんねん/)}`);
  console.log('   受けの瞬間:', impacts.join(' '));
  console.log(`   斬り: 弱点 ${cnt(/ダメージ！/)} ／ カチン ${cnt(/カチン/)} ／ たおした ${cnt(/たおした/)} ／ 最終`, JSON.stringify(await info()));
}
if (mode==='C') {
  // はじめて遊ぶ人: 画面の案内の文だけを読んで動く。ルールは知らない。
  const t00=Date.now(); const log=[]; let lastG='', cleared=false, deaths=0, blocksTried=0, parry=0;
  await v.evaluate(()=>{ window.__msgs=[]; const el=document.getElementById('g-msg'); new MutationObserver(()=>window.__msgs.push(el.textContent)).observe(el,{childList:true,characterData:true,subtree:true}); });
  while(Date.now()-t00<100000){
    const i=await info(); if(!i) break; if(i.stage>=2){cleared=true; log.push(`${((Date.now()-t00)/1000).toFixed(1)}s ステージ2にすすんだ hearts=${i.hearts}`); break;}
    if(i.hearts<=0) break;
    const g=await guide(); if(g!==lastG){ log.push(`${((Date.now()-t00)/1000).toFixed(1)}s [${i.phase}] 案内: ${g.replace(/\s+/g,' ').slice(0,70)}`); lastG=g; }
    await v.waitForTimeout(rnd(250,500));                    // 読んで反応するまで
    const g2=await guide();
    if(/受け/.test(g2) && /くるぞ|いま|受ける練習/.test(g2)){ blocksTried++; await mv(880,300,rnd(200,300)); const t1=Date.now(); while(Date.now()-t1<1800 && (await info()).phase==='windup') await v.waitForTimeout(50); await v.waitForTimeout(300); await mv(450,300,400); }
    else if(/よこ斬り|たて斬り/.test(g2)){ const axis=/よこ斬り/.test(g2)?'h':'v'; await swing(axis); }
  }
  const msgs=await v.evaluate(()=>window.__msgs); console.log(log.join('\n')); console.log('受けをためした回数',blocksTried,'／ステージ2到達',cleared,'／最終',await info());
  console.log('出たメッセージ:',[...new Set(msgs)].join(' | '));
}
console.log(errs); await b.close();
