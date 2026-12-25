// 4つのページ（ひとり・ふたり・まほう・たちいち）で共通の部品：音の出口と消音、やめる、題名の絵、手ごたえの絵、けっか。
// カメラ・姿勢・点の計算には関係しない。
// 古い iPad の Safari（16より前）には roundRect がないので、ふつうの四角でまねする
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = (tag, id, html="") => { const e = document.createElement(tag); if(id) e.id = id; e.innerHTML = html; return e; };
export const ui = { paused:false, playing:false };

// ---------- 音：全部の音を master 1つに通す ----------
const MASTER = .7;                       // 1つの音の上限 .35 × .7 ＝ およそ .25
let ac = null, master = null, muted = false;
try{ muted = localStorage.getItem("bodyTarget.mute") === "1"; }catch(e){}
export function out(ctx){
  if(ctx !== ac){ ac = ctx; master = ac.createGain(); master.gain.value = muted ? 0 : MASTER; master.connect(ac.destination); }
  return master;
}
export const vol = v => Math.max(.001, Math.min(.35, v));
document.addEventListener("visibilitychange", () => { if(!ac) return; try{ if(document.hidden) ac.suspend(); else ac.resume(); }catch(e){} });
document.addEventListener("pointerdown", () => { if(ac && ac.state !== "running" && !document.hidden) try{ ac.resume(); }catch(e){} });
const mb = el("button", "uiMute"); mb.type = "button";
const syncMute = () => { mb.textContent = muted ? "🔇" : "🔊"; mb.setAttribute("aria-label", muted ? "おとを だす" : "おとを けす"); };
mb.onclick = () => { muted = !muted; try{ localStorage.setItem("bodyTarget.mute", muted ? "1" : "0"); }catch(e){} if(master) master.gain.value = muted ? 0 : MASTER; syncMute(); };
syncMute(); document.body.append(mb);

// あとで鳴らす音：やめた時に まとめて消せるように
const timers = new Set();
export function later(fn, ms){ const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); }
export function clearLater(){ for(const id of timers) clearTimeout(id); timers.clear(); }

// ---------- やめる ----------
const qb = el("button", "uiQuit", "✕ やめる"); qb.type = "button";
const ask = el("div", "uiAsk", '<div><b>おしまいに する？</b><div class="row"><button type="button" class="go alt">つづける</button><button type="button" class="sub">やめる</button></div></div>'); ask.hidden = true;
document.body.append(qb, ask);
export function setupQuit(onQuit){
  qb.onclick = () => { ui.paused = true; ask.hidden = false; };
  ask.querySelector(".go").onclick = () => { ui.paused = false; ask.hidden = true; };
  ask.querySelector(".sub").onclick = () => { ui.paused = false; ask.hidden = true; clearLater(); onQuit(); };
}
export function setPlaying(on){ if(on === ui.playing) return; ui.playing = on; document.body.classList.toggle("playing", on); if(!on){ ui.paused = false; ask.hidden = true; } }

// ---------- 絵の部品 ----------
const INK = "#2b2350", TAU = Math.PI*2;
function burstPath(c, x, y, r, n, inner, rot=0){ c.beginPath(); for(let i=0;i<n*2;i++){ const a = rot + i*Math.PI/n, q = i%2 ? r*inner : r; c.lineTo(x+Math.cos(a)*q, y+Math.sin(a)*q); } c.closePath(); }
export function bullseye(c, x, y, r, gold=false){
  const A = gold ? "#ffb700" : "#ff3f56", B = gold ? "#fff6c2" : "#fff";
  for(const [k,col] of [[1,A],[.7,B],[.42,A],[.16,B]]){ c.fillStyle = col; c.beginPath(); c.arc(x,y,r*k,0,TAU); c.fill(); }
  c.fillStyle = "rgba(255,255,255,.38)"; c.beginPath(); c.ellipse(x-r*.42, y-r*.52, r*.3, r*.15, -.7, 0, TAU); c.fill();
}
function glove(c, x, y, r, col, dir, aim){            // dir=おやゆびの向き（-1/1）、aim=うでの向き
  c.save(); c.translate(x,y); c.rotate(aim); c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = r*.17;
  c.fillStyle = "#fff"; c.beginPath(); c.roundRect(-r*1.42,-r*.52,r*.6,r*1.04,r*.18); c.fill(); c.stroke();
  c.fillStyle = col; c.beginPath(); c.ellipse(0,0,r*1.02,r*.9,0,0,TAU); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(-r*.12, dir*r*.62, r*.5, r*.32, dir*.35, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.ellipse(r*.28,-dir*r*.42,r*.34,r*.14,dir*.35,0,TAU); c.fill();
  c.restore();
}
// こども：足もと(x,y)、s=1つぶんの大きさ（ぜんたい およそ 3s）。lh/rh=手の位置（画面の座標）
export function kid(c, x, y, s, o){
  c.save(); c.lineJoin = c.lineCap = "round"; const lw = s*.09, hop = o.hop||0, by = y - hop;
  if(o.shadow !== false){ c.fillStyle = "rgba(43,35,80,.22)"; c.beginPath(); c.ellipse(x, y+s*.04, s*.85, s*.15, 0, 0, TAU); c.fill(); }
  const limb = (x0,y0,qx,qy,x1,y1,w,col) => { for(const [ww,cc] of [[w+lw*2,INK],[w,col]]){ c.strokeStyle = cc; c.lineWidth = ww; c.beginPath(); c.moveTo(x0,y0); c.quadraticCurveTo(qx,qy,x1,y1); c.stroke(); } };
  limb(x-s*.24, by-s*.75, x-s*.3, by-s*.4, x-s*.32, y-s*.14, s*.26, o.pants); limb(x+s*.24, by-s*.75, x+s*.3, by-s*.4, x+s*.32, y-s*.14, s*.26, o.pants);
  c.strokeStyle = INK; c.lineWidth = lw; for(const k of [-1,1]){ c.fillStyle = "#fff"; c.beginPath(); c.ellipse(x+k*s*.4, y-s*.09, s*.25, s*.13, 0, 0, TAU); c.fill(); c.stroke(); }
  if(o.cape){ c.fillStyle = o.cape; c.beginPath(); c.moveTo(x-s*.35,by-s*1.72); c.quadraticCurveTo(x-s*1.05,by-s*.9,x-s*.85,by-s*.35); c.quadraticCurveTo(x,by-s*.1,x+s*.85,by-s*.35); c.quadraticCurveTo(x+s*1.05,by-s*.9,x+s*.35,by-s*1.72); c.closePath(); c.fill(); c.stroke(); }
  c.fillStyle = o.shirt; c.beginPath(); c.roundRect(x-s*.5, by-s*1.72, s, s*1.05, s*.36); c.fill(); c.stroke();
  c.fillStyle = o.mark||"#fff"; burstPath(c, x, by-s*1.18, s*.23, 5, .5, -Math.PI/2); c.fill();
  const arm = (k,h,col) => { const sx = x+k*s*.42, sy = by-s*1.5, dx = h.x-sx, dy = h.y-sy, a = Math.atan2(dy,dx);
    limb(sx,sy, sx+dx*.5, sy+dy*.5+s*.18, h.x-Math.cos(a)*s*.3, h.y-Math.sin(a)*s*.3, s*.23, o.shirt);
    if(o.bare){ c.fillStyle = "#ffd9b8"; c.strokeStyle = INK; c.lineWidth = lw; c.beginPath(); c.arc(h.x,h.y,s*.2,0,TAU); c.fill(); c.stroke(); } else glove(c, h.x, h.y, s*(h.big||.36), col, k*(Math.cos(a) < 0 ? 1 : -1)*k, a); };
  const hx = x+(o.lean||0)*s, hy = by-s*2.28, r = s*.64;
  c.fillStyle = "#ffd9b8"; c.strokeStyle = INK; c.lineWidth = lw;
  for(const k of [-1,1]){ c.beginPath(); c.arc(hx+k*r*.98, hy+r*.1, r*.2, 0, TAU); c.fill(); c.stroke(); }
  c.beginPath(); c.arc(hx,hy,r,0,TAU); c.fill(); c.stroke();
  c.fillStyle = o.hair; c.beginPath(); c.arc(hx,hy,r*1.02,Math.PI*1.03,Math.PI*1.97); c.quadraticCurveTo(hx+r*.55,hy-r*.42,hx+r*.3,hy-r*.28); c.quadraticCurveTo(hx+r*.1,hy-r*.62,hx-r*.12,hy-r*.26); c.quadraticCurveTo(hx-r*.4,hy-r*.6,hx-r*.55,hy-r*.2); c.closePath(); c.fill(); c.stroke();
  if(o.band){ c.strokeStyle = INK; c.lineWidth = r*.3; c.beginPath(); c.arc(hx,hy,r*.96,Math.PI*1.12,Math.PI*1.88); c.stroke(); c.strokeStyle = o.band; c.lineWidth = r*.17; c.stroke(); }
  if(o.hat){ c.fillStyle = o.hat; c.strokeStyle = INK; c.lineWidth = lw; c.beginPath(); c.moveTo(hx-r*.86,hy-r*.5); c.quadraticCurveTo(hx-r*.3,hy-r*1.3,hx+r*.35,hy-r*2.3); c.quadraticCurveTo(hx+r*.45,hy-r*1.2,hx+r*.86,hy-r*.5); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(hx,hy-r*.5,r*1.35,r*.25,0,0,TAU); c.fill(); c.stroke(); c.fillStyle = "#ffd84a"; burstPath(c,hx+r*.02,hy-r*1.05,r*.26,5,.48,-1.5); c.fill(); }
  c.fillStyle = INK; for(const k of [-1,1]){ c.beginPath(); c.ellipse(hx+k*r*.34, hy+r*.08, r*.1, r*.15, 0, 0, TAU); c.fill(); }
  c.fillStyle = "rgba(255,110,110,.5)"; for(const k of [-1,1]){ c.beginPath(); c.ellipse(hx+k*r*.62, hy+r*.36, r*.17, r*.11, 0, 0, TAU); c.fill(); }
  c.fillStyle = "#c8304c"; c.strokeStyle = INK; c.lineWidth = lw*.7; c.beginPath(); c.arc(hx,hy+r*.34,r*(o.wow?.27:.2),0,Math.PI); c.closePath(); c.fill(); c.stroke();
  if(o.lh) arm(-1,o.lh,o.gl||"#36b9ff"); if(o.rh) arm(1,o.rh,o.gr||"#ff62b8");
  c.restore();
}
const BIG = { shirt:"#ffffff", mark:"#ff4a62", pants:"#3a58c9", hair:"#4a2f22", band:"#ff4a62" };
const SMALL = { shirt:"#ffe45c", mark:"#2b9be8", pants:"#e0533a", hair:"#6b4128", band:"#2b9be8" };
export const WIZ = { shirt:"#8d5cf0", mark:"#ffd84a", pants:"#4b2fa8", hair:"#5b3524", cape:"#ff5f8a", hat:"#5b35d0", bare:true };

function rays(c, w, h, cx, cy, a, b, t, n=14){
  c.fillStyle = a; c.fillRect(0,0,w,h); c.fillStyle = b; const R = Math.hypot(w,h);
  for(let i=0;i<n;i++){ const q = i/n*TAU + t*.06; c.beginPath(); c.moveTo(cx,cy); c.arc(cx,cy,R,q,q+Math.PI/n); c.fill(); }
}
function dots(c, w, y0, y1, col){ c.fillStyle = col; for(let r=0,y=y0;y<y1+10;r++,y+=22) for(let x=(r%2)*11;x<w+10;x+=22){ c.beginPath(); c.arc(x,y,1.5+r*.55,0,TAU); c.fill(); } }
export function night(c, w, h, ground){
  const g = c.createLinearGradient(0,0,0,h); g.addColorStop(0,"#1c1250"); g.addColorStop(.55,"#4a2b9c"); g.addColorStop(1,"#a14fc0"); c.fillStyle = g; c.fillRect(0,0,w,h);
  let s = 7; const rnd = () => (s = (s*9301+49297)%233280)/233280, u = Math.min(w,h);
  for(let i=0;i<70;i++){ const x = rnd()*w, y = rnd()*ground*.9, r = u*(.0012+rnd()*.003); c.fillStyle = `rgba(255,255,230,${.35+rnd()*.6})`; if(i%9 === 0){ burstPath(c,x,y,r*4,4,.25); } else { c.beginPath(); c.arc(x,y,r,0,TAU); } c.fill(); }
  const mx = w*.82, my = ground*.2, mr = u*.085; c.fillStyle = "rgba(255,236,170,.16)"; c.beginPath(); c.arc(mx,my,mr*1.7,0,TAU); c.fill(); c.fillStyle = "#ffeeb0"; c.beginPath(); c.arc(mx,my,mr,0,TAU); c.fill(); c.fillStyle = "#f3d98c"; for(const [a,b,r] of [[-.3,-.2,.2],[.3,.25,.26],[.1,-.5,.12]]){ c.beginPath(); c.arc(mx+mr*a,my+mr*b,mr*r,0,TAU); c.fill(); }
  const hill = (y,a,col,k) => { c.fillStyle = col; c.beginPath(); c.moveTo(0,h); for(let i=0;i<=24;i++) c.lineTo(w*i/24, y + Math.sin(i*k+a)*u*.035); c.lineTo(w,h); c.fill(); };
  hill(ground-u*.1, 1, "#5a2f9f", .5);
  const cx = w*.14, cy = ground-u*.1, q = u*.022; c.fillStyle = "#3b1f7a"; for(const [a,b,ww] of [[-3,7,2],[-1,10,2.4],[1.4,6,2]]){ c.fillRect(cx+a*q,cy-b*q,ww*q,b*q+u*.06); c.beginPath(); c.moveTo(cx+(a-.4)*q,cy-b*q); c.lineTo(cx+(a+ww/2)*q,cy-(b+3)*q); c.lineTo(cx+(a+ww+.4)*q,cy-b*q); c.fill(); } c.fillStyle = "#ffd98a"; for(const [a,b] of [[-2.4,5],[-.2,8],[-.2,5],[2,4]]) c.fillRect(cx+a*q,cy-b*q,q*.8,q*1.2);
  hill(ground, 2.4, "#2f7a63", .37); hill(ground+u*.05, .4, "#27664f", .6);
}
export function slimePic(c, x, y, r, sq=1, a="#8bf0a0", b="#35b46a"){
  c.save(); c.translate(x,y); c.scale(2-sq, sq); c.strokeStyle = INK; c.lineWidth = r*.09; const g = c.createLinearGradient(0,-r,0,r*.7); g.addColorStop(0,a); g.addColorStop(1,b); c.fillStyle = g;
  c.beginPath(); c.moveTo(-r,r*.6); c.bezierCurveTo(-r*1.05,-r*.5,-r*.45,-r*.7,0,-r*1.15); c.bezierCurveTo(r*.45,-r*.7,r*1.05,-r*.5,r,r*.6); c.quadraticCurveTo(0,r*.95,-r,r*.6); c.fill(); c.stroke();
  c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.ellipse(-r*.42,-r*.3,r*.2,r*.1,-.8,0,TAU); c.fill();
  for(const k of [-1,1]){ c.fillStyle = "#fff"; c.beginPath(); c.arc(k*r*.32,r*.02,r*.21,0,TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(k*r*.32,r*.05,r*.11,0,TAU); c.fill(); }
  c.lineWidth = r*.07; c.lineCap = "round"; c.beginPath(); c.arc(0,r*.24,r*.17,.15*Math.PI,.85*Math.PI); c.stroke(); c.restore();
}
const ease = t => t<0?0:t>1?1:t*t*(3-2*t);
function punchK(t, at, d=.13){ const q = t-at; return q < -.16 ? 0 : q < 0 ? ease((q+.16)/.16) : q < d*2.4 ? 1 : 1-ease((q-d*2.4)/.25); }   // だす→とめる→もどす
function pow(c, x, y, r, q, txt){ if(q<0||q>.7) return; const k = q<.1 ? q/.1 : 1, a = q>.5 ? 1-(q-.5)/.2 : 1; c.save(); c.globalAlpha = a; c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = r*.1;
  c.fillStyle = "#ffe23d"; burstPath(c,x,y,r*1.5*k,10,.6,.2); c.fill(); c.stroke(); c.fillStyle = "#fff"; burstPath(c,x,y,r*.95*k,10,.6,.2); c.fill();
  if(txt){ c.font = `900 ${r*.62}px "Hiragino Maru Gothic ProN","Yu Gothic",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.translate(x,y); c.rotate(-.14); c.lineWidth = r*.16; c.strokeText(txt,0,0); c.fillStyle = "#ff3f56"; c.fillText(txt,0,0); } c.restore();
  c.save(); c.globalAlpha = a; for(let i=0;i<8;i++){ const an = i/8*TAU+.3, d = r*(1.2+q*4); c.fillStyle = ["#ff3f56","#fff","#36b9ff","#ff62b8"][i%4]; burstPath(c,x+Math.cos(an)*d,y+Math.sin(an)*d+q*q*r*3,r*.2,5,.5,an+q*8); c.fill(); } c.restore();
}
const SCENE = {
  solo(c,w,h,b,t){
    const s = Math.min(b.h/3.7, b.w/7.4), x = b.x+b.w/2, y = b.y+b.h-s*.25; rays(c,w,h,x,y-s*1.7,"#ffc93a","#ffdc6b",t); c.fillStyle = "#ff9a3d"; c.beginPath(); c.ellipse(x,h+h*.1,Math.max(w*.75,s*6),h+h*.1-y+s*.35,0,0,TAU); c.fill(); dots(c,w,h-70,h,"rgba(255,255,255,.22)");
    const q = t%3, kR = punchK(q,.6), kL = punchK(q,2.05), T = [{x:x+s*2.9,y:y-s*2.05},{x:x-s*2.9,y:y-s*1.75}];
    [[0,.6],[1,2.05]].forEach(([i,at]) => { const d = q-at, p = T[i]; if(d < 0 || d > .9){ const g = d > .9 ? Math.min(1,(d-.9)/.2) : 1; bullseye(c,p.x,p.y+Math.sin(t*3+i)*s*.06,s*.68*g); } });
    const mix = (a,b,k) => ({ x:a.x+(b.x-a.x)*k, y:a.y+(b.y-a.y)*k, big:.38+k*.1 });
    kid(c,x,y,s,{...BIG, hop:Math.abs(Math.sin(t*5))*s*.05, lean:(kR-kL)*.12, wow:kR+kL>.5, lh:mix({x:x-s*.85,y:y-s*1.35},{x:T[1].x+s*.45,y:T[1].y},kL), rh:mix({x:x+s*.85,y:y-s*1.35},{x:T[0].x-s*.45,y:T[0].y},kR)});
    pow(c,T[0].x,T[0].y,s*.8,q-.6,"パン！"); pow(c,T[1].x,T[1].y,s*.8,q-2.05,"ポン！");
  },
  duo(c,w,h,b,t){
    const s = Math.min(b.h/3.7, b.w/8.4), x = b.x+b.w/2, y = b.y+b.h-s*.25; rays(c,w,h,x,y-s*1.6,"#3fb2f5","#66c5fa",t);
    c.save(); c.beginPath(); c.moveTo(w/2+h*.09,0); c.lineTo(w,0); c.lineTo(w,h); c.lineTo(w/2-h*.09,h); c.clip(); rays(c,w,h,x,y-s*1.6,"#f76bb9","#fb8ccb",t); c.restore();
    c.strokeStyle = "#fff"; c.lineWidth = 8; c.beginPath(); c.moveTo(w/2+h*.09,-5); c.lineTo(w/2-h*.09,h+5); c.stroke(); dots(c,w,h-70,h,"rgba(255,255,255,.22)");
    const q = t%2.6, k = punchK(q,1.0), T = { x, y:y-s*2.1 }, A = x-s*2.3, B = x+s*2.3, m = (a,b,k) => ({ x:a.x+(b.x-a.x)*k, y:a.y+(b.y-a.y)*k, big:.38 }), d = q-1, s2 = s*.82;
    if(d < 0 || d > .9) bullseye(c,T.x,T.y,s*.85*(d>.9?Math.min(1,(d-.9)/.25):1)*(1+Math.sin(t*5)*.03),true);
    kid(c,A,y,s,{...BIG, gl:"#36b9ff", gr:"#36b9ff", lean:k*.14, wow:k>.5, hop:Math.abs(Math.sin(t*5))*s*.05, lh:{x:A-s*.9,y:y-s*(1.4+k*1.1)}, rh:m({x:A+s*.8,y:y-s*1.4},{x:T.x-s*.45,y:T.y},k)});
    kid(c,B,y,s2,{...SMALL, gl:"#ff62b8", gr:"#ff62b8", lean:-k*.14, wow:k>.5, hop:Math.abs(Math.cos(t*5))*s*.05, rh:{x:B+s2*.9,y:y-s2*(1.4+k*1.1)}, lh:m({x:B-s2*.8,y:y-s2*1.4},{x:T.x+s*.45,y:T.y},k)});
    pow(c,T.x,T.y,s,d,"やった！");
  },
  magic(c,w,h,b,t,cache){
    const s = Math.min(b.h/3.9, b.w/7.6), x = b.x+b.w/2, y = b.y+b.h-s*.2;
    if(!cache.bg || cache.k !== w+"/"+h+"/"+Math.round(y)){ cache.bg = document.createElement("canvas"); cache.bg.width = Math.round(w); cache.bg.height = Math.round(h); cache.k = w+"/"+h+"/"+Math.round(y); night(cache.bg.getContext("2d"),w,h,y-s*.35); }
    c.drawImage(cache.bg,0,0,w,h);
    const q = t%4.2, K = { x:x-s*1.7, y }, C = { x:x+s*.05, y:y-s*2.1 }, R = s*.72, p = Math.min(1,q/1.7), a = Math.PI*.9+p*TAU, hand = q<1.75 ? {x:C.x+Math.cos(a)*R,y:C.y+Math.sin(a)*R} : {x:C.x-R*.2,y:C.y+R*.1};
    const S = { x:x+s*2.7, y:y-s*.62 }, dead = q-2.55;
    if(dead < 0) slimePic(c,S.x,S.y,s*.85,1+Math.sin(t*5)*.06); else if(dead > 1.2) slimePic(c,S.x,S.y,s*.85*Math.min(1,(dead-1.2)/.3));
    kid(c,K.x,K.y,s,{...WIZ, wow:q>1.75&&q<3.4, lh:{x:K.x-s*.8,y:y-s*(q>1.9&&q<3.3?2.3:.95)}, rh:hand});
    const trace = (lw,col) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = "round"; c.beginPath(); c.arc(C.x,C.y,R,Math.PI*.9,a); c.stroke(); };
    if(q < 2){ c.save(); c.globalAlpha = q>1.75 ? (2-q)*4 : 1; trace(s*.42,"rgba(255,150,50,.35)"); trace(s*.24,"rgba(255,210,90,.75)"); trace(s*.09,"#fff"); c.restore(); }
    if(q > 1.75 && dead < 0){ const e = ((q-1.75)/.8)**2; for(let i=5;i>=0;i--){ const f = Math.max(0,e-i*.05), X = C.x+(S.x-C.x)*f, Y = C.y+(S.y-C.y)*f, r = s*(.6-i*.075); c.globalAlpha = 1-i*.15; c.fillStyle = i ? "#ff7a2b" : "#ffcf3f"; c.beginPath(); c.arc(X,Y,r,0,TAU); c.fill(); } c.globalAlpha = 1; c.fillStyle = "#fff6c0"; c.beginPath(); c.arc(C.x+(S.x-C.x)*e,C.y+(S.y-C.y)*e,s*.3,0,TAU); c.fill(); }
    pow(c,S.x,S.y,s,dead,"ドーン！");
  },
  check(c,w,h,b,t){
    const s = Math.min(b.h/3.7, b.w/8.4), x = b.x+b.w/2, y = b.y+b.h-s*.25; rays(c,w,h,x,y-s*1.6,"#58d48f","#7fe3ab",t); dots(c,w,h-70,h,"rgba(255,255,255,.25)");
    const q = t%3, ok = ease((q-.8)/.3);
    [[x-s*2.15,s,BIG],[x+s*2.15,s*.84,SMALL]].forEach(([X,z,o]) => { const y0 = y-s*3.15; c.strokeStyle = ok>.5 ? "#fff" : "rgba(43,35,80,.45)"; c.lineWidth = s*.12; c.lineJoin = "round"; c.setLineDash(ok>.5?[]:[s*.3,s*.22]); c.beginPath(); c.roundRect(X-s*1.95,y0,s*3.9,s*3.3,s*.3); c.stroke(); c.setLineDash([]);
      kid(c,X,y,z,{...o, wow:ok>.5, lh:{x:X-z*(.8+ok*.85),y:y-z*(1.1+ok*.45)}, rh:{x:X+z*(.8+ok*.85),y:y-z*(1.1+ok*.45)}});
      if(ok > .5){ c.fillStyle = "#1f9d5b"; c.strokeStyle = "#fff"; c.lineWidth = s*.07; c.beginPath(); c.arc(X+s*1.75,y0+s*.1,s*.36,0,TAU); c.fill(); c.stroke(); c.lineWidth = s*.13; c.lineCap = "round"; c.beginPath(); c.moveTo(X+s*1.59,y0+s*.1); c.lineTo(X+s*1.72,y0+s*.24); c.lineTo(X+s*1.93,y0-s*.03); c.stroke(); } });
  },
};
// 題名の うしろの絵。題名が出ている間だけ動かす
export function titleScene(kind, panel){
  const cv = document.createElement("canvas"); cv.id = "scene"; document.body.insertBefore(cv, panel); const c = cv.getContext("2d"), cache = {}; let last = -1, key = "";
  const tick = ts => {
    const on = !panel.hidden; if(cv.hidden === on) cv.hidden = !on;
    if(on){
      const d = Math.min(2, devicePixelRatio||1), w = innerWidth, h = innerHeight, b = panel.querySelector(".hole").getBoundingClientRect(), k = [w,h,d,b.x,b.y,b.width,b.height].join();
      if((!reduce && ts-last > 30) || k !== key){ if(k !== key){ cv.width = w*d; cv.height = h*d; key = k; } last = ts; c.setTransform(d,0,0,d,0,0); SCENE[kind](c,w,h,{x:b.x,y:b.y,w:b.width,h:b.height},reduce ? .45 : ts/1000,cache); }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---------- 手のしるし（グローブ）と 的：1回だけ かいて 使い回す ----------
const sprites = {};
function sprite(name, size, paint){ if(!sprites[name]){ const k = document.createElement("canvas"); k.width = k.height = size; paint(k.getContext("2d"), size/2); sprites[name] = k; } return sprites[name]; }
export function drawGlove(c, x, y, r, col, right){
  const im = sprite("g"+col+right, 192, (g,m) => { const q = g.createRadialGradient(m,m,m*.3,m,m,m); q.addColorStop(0,col); q.addColorStop(1,"rgba(255,255,255,0)"); g.globalAlpha = .75; g.fillStyle = q; g.fillRect(0,0,m*2,m*2); g.globalAlpha = 1; glove(g,m,m,m*.52,col,right?-1:1,-Math.PI/2); g.fillStyle = "#fff"; burstPath(g,m,m,m*.24,5,.5,-Math.PI/2); g.fill(); });
  const z = r/.52; c.drawImage(im, x-z, y-z, z*2, z*2);
}
export function drawTarget(c, x, y, r, halo){
  const im = sprite("t"+halo, 256, (g,m) => { const q = g.createRadialGradient(m,m,m*.4,m,m,m); q.addColorStop(0,halo); q.addColorStop(1,"rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0,0,m*2,m*2); g.fillStyle = "#fff"; g.beginPath(); g.arc(m,m,m*.59,0,TAU); g.fill(); bullseye(g,m,m,m*.54); });
  const z = r/.54; c.drawImage(im, x-z, y-z, z*2, z*2);
}

// ---------- とくべつな まと：きん（おおきい・ひかる）／はねつき（とびまわる）／くすだま（さいごの おおもの） ----------
export function drawGold(c, x, y, r, t){
  c.save(); c.translate(x,y); c.rotate(reduce ? 0 : t*.7); c.fillStyle = "rgba(255,214,70,.42)"; burstPath(c,0,0,r*1.75,10,.62); c.fill(); c.rotate(reduce ? 0 : -t*1.5); c.fillStyle = "#ffe98a"; c.strokeStyle = "#b86a00"; c.lineWidth = r*.05; burstPath(c,0,0,r*1.32,12,.8); c.fill(); c.stroke(); c.restore();
  bullseye(c,x,y,r*.98,true); c.fillStyle = "#ff8a00"; burstPath(c,x,y,r*.4,5,.48,-Math.PI/2); c.fill();
  c.fillStyle = "#fff"; for(let i=0;i<4;i++){ const a = i*TAU/4+t*1.3, k = r*.24*(.5+.5*Math.abs(Math.sin(t*2.6+i*1.7))); burstPath(c,x+Math.cos(a)*r*1.42,y+Math.sin(a)*r*1.42,k,4,.25); c.fill(); }
}
export function drawWing(c, x, y, r, t, halo){
  const f = reduce ? .2 : Math.sin(t*11)*.42; c.save(); c.translate(x,y); c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = r*.09;
  for(const k of [-1,1]){ c.save(); c.scale(k,1); c.translate(r*.72,-r*.15); c.rotate(-.35+f); c.fillStyle = "#fff"; c.beginPath(); c.moveTo(0,r*.3); c.quadraticCurveTo(r*.2,-r*.95,r*1.65,-r*1.0); c.quadraticCurveTo(r*1.72,-r*.6,r*1.34,-r*.5); c.quadraticCurveTo(r*1.42,-r*.15,r*1.0,-r*.08); c.quadraticCurveTo(r*.95,r*.3,0,r*.45); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  c.restore(); drawTarget(c,x,y,r,halo);
}
export function drawKusu(c, x, y, r, t, left, punch){          // left=のこり（1→0）、punch=いま うたれた（1→0）
  const z = r*(1-punch*.12), dmg = 1-left; c.save(); c.translate(x+(punch>0 ? Math.sin(punch*30)*r*.05 : 0),y); c.rotate(Math.sin(t*3)*.07); c.lineJoin = c.lineCap = "round";
  c.fillStyle = "rgba(255,240,150,.3)"; burstPath(c,0,0,r*1.5,14,.72,t*.5); c.fill();
  c.save(); c.beginPath(); c.arc(0,0,z,0,TAU); c.clip(); for(let i=0;i<8;i++){ c.fillStyle = ["#ff3f56","#ffcf24","#36b9ff","#46cf7b"][i%4]; c.beginPath(); c.moveTo(0,-z*1.1); c.arc(0,-z*1.1,z*2.4,Math.PI*(.5+(i-4)*.11),Math.PI*(.5+(i-3)*.11)); c.fill(); }
  c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.ellipse(-z*.4,-z*.55,z*.3,z*.16,-.7,0,TAU); c.fill(); c.restore();
  c.strokeStyle = INK; c.lineWidth = r*.07; c.beginPath(); c.arc(0,0,z,0,TAU); c.stroke();
  c.fillStyle = "#fff"; c.beginPath(); c.ellipse(0,z*.12,z*.56,z*.44,0,0,TAU); c.fill(); c.fillStyle = INK;
  for(const k of [-1,1]){ if(punch > .15){ c.lineWidth = r*.06; c.beginPath(); c.moveTo(k*z*.32,-z*.08); c.lineTo(k*z*.14,z*.03); c.lineTo(k*z*.32,z*.12); c.stroke(); } else { c.beginPath(); c.ellipse(k*z*.22,0,z*.07,z*.11,0,0,TAU); c.fill(); } }
  c.fillStyle = "#c8304c"; c.beginPath(); c.arc(0,z*.2,z*(.12+dmg*.1),0,Math.PI); c.closePath(); c.fill();
  c.strokeStyle = "#fff"; for(let i=0;i<Math.round(dmg*6);i++){ const a = 1.1+i*2.4; c.lineWidth = r*.055; c.beginPath(); c.moveTo(Math.cos(a)*z*.98,Math.sin(a)*z*.98); c.lineTo(Math.cos(a+.16)*z*.8,Math.sin(a+.16)*z*.8); c.lineTo(Math.cos(a-.1)*z*.68,Math.sin(a-.1)*z*.68); c.lineTo(Math.cos(a+.12)*z*.52,Math.sin(a+.12)*z*.52); c.stroke(); }
  c.restore();
}
// とぶ道：からだの まわりの 弧。出た所から はじまり、行ったり来たり（ok で 画面や からだの上を さける）
export function flyPath(c0, p, ok, amps=[.62,.42,.26]){
  const side = p.x < c0.x ? -1 : 1, rad = Math.hypot(p.x-c0.x,p.y-c0.y), phi = Math.atan2(p.y-c0.y,(p.x-c0.x)*side), at = a => ({ x:c0.x+side*rad*Math.cos(a), y:c0.y+rad*Math.sin(a) });
  for(const amp of amps) if([-1,-.5,.5,1].every(k => ok(at(phi+amp*k)))) return { at:q => at(phi+amp*Math.sin(q)) };
  return null;
}
// ラッシュ：ふちを ながれる 矢じるしと、さいごの 3・2・1
export function rushFrame(c, W, H, t, left){
  const b = H*.034, s = b*3.2, o = reduce ? 0 : (t*W*.16)%s; c.save(); c.globalAlpha = Math.min(1,(10-left)*3); c.fillStyle = "#ff5a2b"; c.fillRect(0,0,W,b); c.fillRect(0,H-b,W,b); c.fillStyle = "#ffe23d";
  for(let x=-s;x<W+s;x+=s) for(const [y,k] of [[0,1],[H-b,-1]]){ const X = k>0 ? x+o : W-x-o; c.beginPath(); c.moveTo(X,y); c.lineTo(X+k*s*.32,y); c.lineTo(X+k*s*.56,y+b/2); c.lineTo(X+k*s*.32,y+b); c.lineTo(X,y+b); c.lineTo(X+k*s*.24,y+b/2); c.closePath(); c.fill(); }
  if(left <= 3 && left > 0){ const n = Math.ceil(left), q = n-left, F = H*.24*(1.25-.25*Math.min(1,q/.15)); c.globalAlpha = .85-.55*q; c.font = `900 ${F}px "Hiragino Maru Gothic ProN","Yu Gothic",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = F*.16; c.strokeStyle = INK; c.strokeText(n,W/2,H*.24); c.fillStyle = "#ffe23d"; c.fillText(n,W/2,H*.24); }
  c.restore();
}
// けっかに ならべる 小さな絵（とった とくべつな まと）
export function getRow(box, list){
  box.textContent = ""; const d = Math.min(2,devicePixelRatio||1);
  for(const [kind,n] of list){ if(!n) continue; const s = document.createElement("span"), k = document.createElement("canvas"); k.width = k.height = 52*d; k.setAttribute("aria-hidden","true"); const c = k.getContext("2d"); c.scale(d,d); if(kind === "gold") drawGold(c,26,26,14,.4); else if(kind === "fly") drawWing(c,26,29,11,.05,"rgba(255,214,90,0)"); else drawKusu(c,26,26,17,0,1,0); s.append(k, `×${n}`); box.append(s); }
}

// ---------- 当たった手ごたえ：白い ひかり→わ→ほうしゃ線→われた的 ----------
let hits = [];
export const impact = {
  add(x, y, r, cols=["#ff3f56","#fff"], big=false){ if(hits.length > 7) hits.shift(); hits.push({ x, y, r, cols, big, age:0, a:Math.random()*TAU }); },
  update(dt){ for(const f of hits) f.age += dt; hits = hits.filter(f => f.age < .6); }, clear(){ hits = []; },
  draw(c){
    c.save(); c.lineCap = "round";
    for(const f of hits){ const t = f.age, r = f.r, z = f.big ? 1.35 : 1;
      if(t < .07){ c.fillStyle = "#fff"; c.beginPath(); c.arc(f.x,f.y,r*1.15,0,TAU); c.fill(); }
      if(t < .32){ const k = t/.32; c.globalAlpha = 1-k; c.strokeStyle = "#fff6b8"; c.lineWidth = r*.42*(1-k)+2; c.beginPath(); c.arc(f.x,f.y,r*(1+1.7*z*Math.sqrt(k)),0,TAU); c.stroke(); }
      if(t < .22){ const k = t/.22; c.globalAlpha = 1; c.strokeStyle = "#ffe23d"; c.lineWidth = r*.17*(1-k)+1; c.beginPath(); for(let i=0;i<8;i++){ const a = f.a+i*TAU/8; c.moveTo(f.x+Math.cos(a)*r*(1.2+k*z),f.y+Math.sin(a)*r*(1.2+k*z)); c.lineTo(f.x+Math.cos(a)*r*(1.6+k*2.1*z),f.y+Math.sin(a)*r*(1.6+k*2.1*z)); } c.stroke(); }
      const k = t/.6; c.globalAlpha = 1-k*k; for(let i=0;i<4;i++){ const a = f.a+i*TAU/4, d = r*(.2+3*z*k), X = f.x+Math.cos(a)*d, Y = f.y+Math.sin(a)*d+r*3.2*k*k; c.save(); c.translate(X,Y); c.rotate(a+t*7); for(const [q,j] of [[.72,0],[.38,1]]){ c.fillStyle = f.cols[j%f.cols.length]; c.beginPath(); c.moveTo(0,0); c.arc(0,0,r*q,-.6,.7); c.fill(); } c.restore(); }
      c.globalAlpha = 1; }
    c.restore();
  } };
// 「5コンボ！」などの 大きな ことば（点のある所を かくさないよう 上に出す）
let cheer = null;
export const shout = { set(text, col="#ffe23d"){ cheer = { text, col, age:0 }; }, clear(){ cheer = null; }, update(dt){ if(cheer && (cheer.age += dt) > .9) cheer = null; },
  draw(c, W, H){ if(!cheer) return; const t = cheer.age, k = t<.12 ? t/.12*1.2 : 1+Math.max(0,.2-(t-.12)*1.5), F = Math.min(H*.12, W*.09); c.save(); c.globalAlpha = t>.65 ? (.9-t)/.25 : 1; c.translate(W/2,H*.23); c.rotate(-.05); c.scale(k,k); c.font = `900 ${F}px "Hiragino Maru Gothic ProN","Yu Gothic",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = F*.24; c.strokeStyle = INK; c.strokeText(cheer.text,0,0); c.fillStyle = cheer.col; c.fillText(cheer.text,0,0); c.restore(); } };

// ---------- 紙ふぶき ----------
let conf = null;
export function stopConfetti(){ if(conf){ cancelAnimationFrame(conf.id); conf.cv.remove(); conf = null; } }
export function confetti(){
  stopConfetti(); if(reduce) return; const cv = el("canvas","confetti"); document.body.append(cv); const d = Math.min(2,devicePixelRatio||1), w = innerWidth, h = innerHeight; cv.width = w*d; cv.height = h*d; const c = cv.getContext("2d"); c.scale(d,d);
  const P = Array.from({length:110}, (_,i) => { const L = i%2; return { x:L?-10:w+10, y:h*.75, vx:(L?1:-1)*w*(.12+Math.random()*.62), vy:-h*(.75+Math.random()*.95), r:Math.random()*6, s:7+Math.random()*9, c:["#ff3f56","#ffcf24","#36b9ff","#ff62b8","#46cf7b","#9a6bff"][i%6] }; });
  let t0 = 0, last = 0; const me = conf = { cv, id:0 };
  const f = ts => { if(conf !== me) return; t0 = t0||ts; const dt = Math.min(.05,(ts-(last||ts))/1000), t = (ts-t0)/1000; last = ts; if(t > 3){ stopConfetti(); return; }
    c.clearRect(0,0,w,h); c.globalAlpha = t>2.4 ? (3-t)/.6 : 1; for(const p of P){ p.vy += h*1.15*dt; p.vy = Math.min(p.vy,h*.42); p.vx *= 1-dt*.9; p.x += p.vx*dt; p.y += p.vy*dt; p.r += dt*6; c.save(); c.translate(p.x,p.y); c.rotate(p.r); c.scale(1,Math.cos(p.r*1.7)); c.fillStyle = p.c; c.fillRect(-p.s/2,-p.s*.3,p.s,p.s*.6); c.restore(); } me.id = requestAnimationFrame(f); };
  me.id = requestAnimationFrame(f);
}
export const starSVG = '<svg viewBox="-55 -55 110 106" aria-hidden="true"><path d="M0-46 13-17 45-14 21 7 28 39 0 22-28 39-21 7-45-14-13-17Z"/></svg>';
export const crownSVG = '<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M8 20 30 42 50 8 70 42 92 20 84 70H16Z" fill="#ffcf24" stroke="#2b2350" stroke-width="7" stroke-linejoin="round"/><circle cx="50" cy="54" r="7" fill="#ff4a62"/></svg>';
export const medalSVG = '<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M30 2 50 36 70 2" fill="none" stroke="#fff" stroke-width="15"/><circle cx="50" cy="50" r="25" fill="#ffe9a0" stroke="#2b2350" stroke-width="6"/><path d="M50 34 55 45 67 46 58 54 61 66 50 60 39 66 42 54 33 46 45 45Z" fill="#ff9a3d"/></svg>';

// ---------- けっか：点が かぞえあがる→星が 1つずつ→紙ふぶき。さわると とばす ----------
let run = null;
export function stopResult(){ if(run) run.dead = true; run = null; stopConfetti(); clearLater(); }
export function showResult(panel, { numbers, stars=null, party=false, beep }){      // numbers=[[要素, 数]…]
  stopResult(); const me = run = { dead:false, skip:false }, box = panel.querySelector(".stars"), S = box ? [...box.children] : []; S.forEach(s => s.classList.remove("on")); if(box) box.setAttribute("aria-label", `ほし ${stars||0}こ`);
  const dur = reduce ? .01 : .9; let t0 = 0, shown = 0, step = 0;
  panel.onpointerdown = () => { me.skip = true; };
  const f = ts => { if(me.dead) return; t0 = t0||ts; const t = me.skip ? 99 : (ts-t0)/1000, k = Math.min(1,t/dur), e = 1-(1-k)**3;
    for(const [n,v] of numbers) n.textContent = Math.round(v*e);
    if(k < 1 && Math.floor(t/.08) > step){ step = Math.floor(t/.08); beep(420+k*420,.05,"triangle",.1); }
    while(stars && shown < stars && t > dur+.15+shown*.38){ S[shown].classList.add("on"); beep([659,784,1047][shown],.28,"triangle",.24); shown++; }
    if(t > dur+.25+(stars||0)*.38){ if(party) confetti(); [523,659,784,1047].forEach((q,i) => later(() => beep(q,.22,"triangle",.2), i*90)); panel.onpointerdown = null; run = null; return; }
    requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
export const starsHTML = starSVG.repeat(3);
document.querySelectorAll(".stars").forEach(s => { s.innerHTML = starsHTML; });
