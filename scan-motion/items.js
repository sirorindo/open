// ===== 飛び出す絵の表（ここに1行足すだけで、スキャンでその絵が出ます）=====
// art    ：絵のファイル（背景を抜いた PNG）。飛び出すときに、その絵だけ読み込みます
// names  ：MobileNet の英語名（先頭一致）。判定結果の確認画面（check.html）で名前を確かめられます
// label  ：日本語名　say：出るときの一言
// motion ：動きの型  drive（走って来て、はずんで、走り去る）／rush（駆け抜ける）／fly（飛ぶ）／dig（掘る・はたらく）／float（ゆらゆら浮かぶ）
// sound  ：音の型    siren／wind／propeller／engine／wave
// face   ：絵が向いている向き（'left' か 'right'）。動く向きに使います
// w      ：絵の大きさ（省略できます）
window.ITEMS = [
  { key: 'fire',  names: ['fire engine'],  label: '消防車', say: 'しょうぼうしゃ だ！', art: 'art/fire.png',  motion: 'drive', sound: 'siren', face: 'left' },
  { key: 'train', names: ['bullet train'], label: '新幹線', say: 'しんかんせん だ！',   art: 'art/train.png', motion: 'rush',  sound: 'wind',  face: 'right' },
];
