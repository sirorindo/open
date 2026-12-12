// 共通の はかりかた：エンジンとは別に、ブラウザの画面更新(rAF)の回数を数える
window.BENCH={
 load(src){return new Promise((ok,ng)=>{if(document.querySelector('script[src="'+src+'"]'))return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ng;document.head.appendChild(s)})},
 measure(warmMs,measureMs){return new Promise(res=>{const t0=performance.now();let last=t0,n=0,mx=0,tStart=0;
  function f(t){const d=t-last;last=t;
   if(t-t0>=warmMs){if(!tStart)tStart=t;else{n++;if(d>mx)mx=d}}
   if(tStart&&t-tStart>=measureMs){res({fps:+(n/((t-tStart)/1000)).toFixed(1),maxMs:+mx.toFixed(0)})}else requestAnimationFrame(f)}
  requestAnimationFrame(f)})},
 async ladder(runs,out,sec){const results=[];window.__results=results;const q=new URLSearchParams(location.search);const m=sec||+q.get('sec')||3;
  out.textContent='';
  for(const r of runs){out.textContent+='… '+r.label+'\n';
   const t0=performance.now();let h;try{h=await r.start()}catch(e){results.push({label:r.label,error:String(e)});out.textContent+='  エラー '+e+'\n';continue}
   const setup=Math.round(performance.now()-t0);
   const s=await BENCH.measure(800,m*1000);
   await h.stop();
   const row={label:r.label,fps:s.fps,maxMs:s.maxMs,setupMs:setup};results.push(row);
   out.textContent=out.textContent.replace('… '+r.label+'\n','')+r.label.padEnd(34)+String(s.fps).padStart(6)+' fps  最大'+String(s.maxMs).padStart(4)+'ms  準備'+String(setup).padStart(5)+'ms\n'}
  window.__done=true;out.textContent+='\nおわり。この画面をスクショして送ってね\n'}
};
