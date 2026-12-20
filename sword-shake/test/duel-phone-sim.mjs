import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 900, height: 600 } });
const v = await ctx.newPage(); const errs=[]; v.on('pageerror', e=>errs.push(''+e));
await v.goto('http://localhost:8080/own/viewer.html?duel&debug');
const p = await ctx.newPage(); await p.setViewportSize({width:390,height:700});
await p.goto('https://localhost:8443/own/phone.html'); await p.locator('input[type=checkbox]').first().check(); await p.click('#start');
await v.waitForTimeout(500);
await v.evaluate(() => { window.__ev=[]; const P=window.__players['1']; const prev=P.fx.onSlash; P.fx.onSlash=(e)=>{ window.__ev.push(e.axis+':'+e.level+'('+e.omega.toFixed(1)+')'); prev(e); }; });
const set=(a,bb,g)=>p.evaluate(([a,bb,g])=>{const e=new Event('deviceorientation');e.alpha=a;e.beta=bb;e.gamma=g;window.dispatchEvent(e)},[a,bb,g]);
const sleep=(ms)=>p.waitForTimeout(ms);

// 本物の持ち方をまねる: 「立てて持つ」姿勢から、世界の軸まわりに手首をふる → W3Cのalpha/beta/gamma に直して送る（スマホがやるのと同じ）
await p.evaluate(async () => {
  const T = await import('/lib/three.module.js');
  const R0 = new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0), Math.PI/2);           // 立てて持つ(beta=90): 画面は手前(南)を向く
  window.__pose = (axis, deg) => {   // axis: 'h'=画面の法線(南)まわり(剣先が左右にふれる) 'v'=東西軸まわり(剣先がまえ/うしろにふれる)
    const ax = axis==='h' ? new T.Vector3(0,-1,0) : new T.Vector3(1,0,0);
    const q = new T.Quaternion().setFromAxisAngle(ax, deg*Math.PI/180).multiply(R0);
    const e = new T.Euler().setFromQuaternion(q, 'ZXY');
    const D = 180/Math.PI;
    const ev = new Event('deviceorientation'); ev.alpha=((e.z*D)+360)%360; ev.beta=e.x*D; ev.gamma=e.y*D; window.dispatchEvent(ev);
  };
});
const pose=(axis,deg)=>p.evaluate(([a,d])=>window.__pose(a,d),[axis,deg]);
async function sweep(axis,from,to,ms){ const n=Math.max(2,Math.round(ms/16)); for(let i=1;i<=n;i++){ const u=i/n, e=10*u**3-15*u**4+6*u**5; await pose(axis, from+(to-from)*e); await sleep(16);} }
for(let i=0;i<8;i++){ await pose('h',0); await sleep(20);} await v.keyboard.press('c'); await sleep(200);
const bl = () => v.evaluate(()=>{const P=window.__players['1']; const q=P.sw.sword.quaternion; const x=2*(q.x*q.y - q.w*q.z), y=1-2*(q.x*q.x+q.z*q.z), z=2*(q.y*q.z + q.w*q.x); return [x,y,z].map(n=>+n.toFixed(2)); });
console.log('立てた blade', await bl());
const res=[];
for(let i=0;i<16;i++){ const axis=i%2?'h':'v'; const sgn=Math.random()<.5?-1:1; await v.evaluate(()=>{window.__ev.length=0});
  const amp=sgn*rn(40,65), ms=rn(130,200);                   // 手首のふり: 40〜65度を 0.13〜0.2秒
  await sweep(axis,0,amp,ms); await sweep(axis,amp,0,rn(450,650));   // ふって、ゆっくりもどす
  await sleep(450); res.push(axis+'→'+((await v.evaluate(()=>window.__ev.join(' ')))||'なし')); }
function rn(a,b){return a+Math.random()*(b-a)}
console.log(res.join('\n'));
const ok=res.filter(r=>r.split('→')[1].startsWith(r[0])).length; console.log(`スマホ版: 狙いの向きで読めた ${ok}/16`);
// 受け: スマホをよこ向きに(画面の法線まわりに90度)
for (const deg of [90,-90]) { await sweep('h',0,deg,250); await sleep(500); console.log('よこ向き',deg,'blade',await bl(), '→うけ判定', await v.evaluate(()=>{ const P=window.__players['1']; const b=new P.sw.sword.position.constructor(0,1,0).applyQuaternion(P.sw.sword.quaternion); return Math.abs(b.y)<0.45&&Math.abs(b.x)>0.65&&P.fx.omega<5; })); await sweep('h',deg,0,300); await sleep(400); }
console.log(errs); await b.close();
