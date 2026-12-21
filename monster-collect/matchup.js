// 族の相性（あとで直せる表）。8族を輪にして、各族は「となり（つぎ）の族」に強い。
// 自分で考えたお話つきの輪で、他の作品の相性表は使っていない。直すときは RING の並びだけ変えればよい。
// 各行の why は、おとなが ゲーム内で説明するときの一言。
window.MATCH = {
  strong: 1.5,   // 有利
  weak: 0.75,    // 不利（強い側から見たときの、やられる側）
  ring: [        // 上から順に「つぎの族に強い」。最後のアクマはケモノに強い
    { fam: 'kemono',  why: 'かけまわって、とぶ ものを つかまえる' },
    { fam: 'tsubasa', why: 'そらから、さかなを ねらう' },
    { fam: 'mizu',    why: 'みずで、きかいを さびさせる' },
    { fam: 'machine', why: 'パワーで、いわを くだく' },
    { fam: 'golem',   why: 'どっしり かまえて、なぐりあいを うけとめる' },
    { fam: 'kakuto',  why: 'どうぐを たたいて こわす' },
    { fam: 'tsukumo', why: 'おふだで、こあくまを つかまえる' },
    { fam: 'akuma',   why: 'おんがくと おやつで、どうぶつを まどわす' }
  ]
};
// 攻める側の族リストと守る側の族リストから、ダメージのばいりつを返す（2族は平均）
window.matchupMul = function (att, def) {
  const r = MATCH.ring.map(x => x.fam); let sum = 0, n = 0;
  for (const a of att) for (const d of def) {
    const ia = r.indexOf(a), id = r.indexOf(d); n++;
    if ((ia + 1) % 8 === id) sum += MATCH.strong; else if ((id + 1) % 8 === ia) sum += MATCH.weak; else sum += 1;
  }
  return sum / n;
};
