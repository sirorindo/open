// ===== 飛び出す絵の表（ここに1行足すだけで、スキャンでその絵が出ます）=====
// art    ：絵のファイル（背景を抜いた PNG）。飛び出すときに、その絵だけ読み込みます
// names  ：MobileNet の英語名（先頭一致）。判定結果の確認画面（check.html）で名前を確かめられます
// label  ：日本語名　say：出るときの一言
// motion ：動きの型  drive（走って来て、はずんで、走り去る）／rush（駆け抜ける）／fly（飛ぶ）／dig（掘る・はたらく）／float（ゆらゆら浮かぶ）／hop（ぴょんぴょん跳ねる：動物）／bounce（上から落ちて、はずむ：食べ物・身の回り）
// sound  ：音の型    siren／wind／propeller／engine／wave／boing／chime
// ※ 絵が入っていない項目は、スキャン中の候補の文字が「文字化け」して読めません。ここに1行足すと、自動で読めるようになります
// face   ：絵が向いている向き（'left' か 'right'）。動く向きに使います
// w      ：絵の大きさ（省略できます）
window.ITEMS = [
  { key: 'fire',  names: ['fire engine'],  label: '消防車', say: 'しょうぼうしゃ だ！', art: 'art/fire.png',  motion: 'drive', sound: 'siren', face: 'left' },
  { key: 'train', names: ['bullet train'], label: '新幹線', say: 'しんかんせん だ！',   art: 'art/train.png', motion: 'rush',  sound: 'wind',  face: 'right' },
  { key: 'ambulance', names: ['ambulance'], label: '救急車', say: '救急車 だ！', art: 'art/ambulance.webp', motion: 'drive', sound: 'siren', face: 'left' },
  { key: 'police_van', names: ['police van'], label: 'パトカー', say: 'パトカー だ！', art: 'art/police_van.webp', motion: 'drive', sound: 'siren', face: 'left' },
  { key: 'garbage_truck', names: ['garbage truck'], label: 'ごみ収集車', say: 'ごみ収集車 だ！', art: 'art/garbage_truck.webp', motion: 'drive', sound: 'engine', face: 'left' },
  { key: 'tractor', names: ['tractor'], label: 'トラクター', say: 'トラクター だ！', art: 'art/tractor.webp', motion: 'dig', sound: 'engine', face: 'left' },
  { key: 'tow_truck', names: ['tow truck'], label: 'レッカー車', say: 'レッカー車 だ！', art: 'art/tow_truck.webp', motion: 'dig', sound: 'engine', face: 'left' },
  { key: 'moving_van', names: ['moving van'], label: '引っ越しトラック', say: '引っ越しトラック だ！', art: 'art/moving_van.webp', motion: 'drive', sound: 'engine', face: 'right' },
  { key: 'steam_locomotive', names: ['steam locomotive'], label: '蒸気機関車', say: '蒸気機関車 だ！', art: 'art/steam_locomotive.webp', motion: 'rush', sound: 'wind', face: 'left' },
  { key: 'airliner', names: ['airliner'], label: '旅客機', say: '旅客機 だ！', art: 'art/airliner.webp', motion: 'fly', sound: 'propeller', face: 'right' },
  { key: 'streetcar', names: ['streetcar'], label: '路面電車', say: '路面電車 だ！', art: 'art/streetcar.webp', motion: 'rush', sound: 'wind', face: 'right' },
  { key: 'forklift', names: ['forklift'], label: 'フォークリフト', say: 'フォークリフト だ！', art: 'art/forklift.webp', motion: 'dig', sound: 'engine', face: 'left' },
  { key: 'pickup', names: ['pickup'], label: 'ピックアップトラック', say: 'ピックアップトラック だ！', art: 'art/pickup.webp', motion: 'drive', sound: 'engine', face: 'left' },
  { key: 'speedboat', names: ['speedboat'], label: 'モーターボート', say: 'モーターボート だ！', art: 'art/speedboat.webp', motion: 'float', sound: 'wave', face: 'right' },
  { key: 'motor_scooter', names: ['motor scooter'], label: 'スクーター', say: 'スクーター だ！', art: 'art/motor_scooter.webp', motion: 'drive', sound: 'engine', face: 'right' },
  { key: 'mountain_bike', names: ['mountain bike'], label: 'マウンテンバイク', say: 'マウンテンバイク だ！', art: 'art/mountain_bike.webp', motion: 'drive', sound: 'wind', face: 'right' },
  { key: 'space_shuttle', names: ['space shuttle'], label: 'スペースシャトル', say: 'スペースシャトル だ！', art: 'art/space_shuttle.webp', motion: 'fly', sound: 'propeller', face: 'right' },
  { key: 'tabby', names: ['tabby'], label: 'ねこ', say: 'ねこ だ！', art: 'art/tabby.webp', motion: 'hop', sound: 'boing', face: 'right' },
  { key: 'golden_retriever', names: ['golden retriever'], label: 'いぬ', say: 'いぬ だ！', art: 'art/golden_retriever.webp', motion: 'hop', sound: 'boing', face: 'right' },
  { key: 'tiger', names: ['tiger,'], label: 'とら', say: 'とら だ！', art: 'art/tiger.webp', motion: 'hop', sound: 'boing', face: 'right' },
  { key: 'lion', names: ['lion,'], label: 'ライオン', say: 'ライオン だ！', art: 'art/lion.webp', motion: 'hop', sound: 'boing', face: 'right' },
  { key: 'zebra', names: ['zebra'], label: 'しまうま', say: 'しまうま だ！', art: 'art/zebra.webp', motion: 'hop', sound: 'boing', face: 'right' },
  { key: 'koala', names: ['koala'], label: 'コアラ', say: 'コアラ だ！', art: 'art/koala.webp', motion: 'hop', sound: 'boing', face: 'right' },
  { key: 'king_penguin', names: ['king penguin'], label: 'ペンギン', say: 'ペンギン だ！', art: 'art/king_penguin.webp', motion: 'hop', sound: 'boing', face: 'right' },
  { key: 'strawberry', names: ['strawberry'], label: 'いちご', say: 'いちご だ！', art: 'art/strawberry.webp', motion: 'bounce', sound: 'chime', face: 'right' },
  { key: 'ice_cream', names: ['ice cream'], label: 'アイスクリーム', say: 'アイスクリーム だ！', art: 'art/ice_cream.webp', motion: 'bounce', sound: 'chime', face: 'right' },
  { key: 'broccoli', names: ['broccoli'], label: 'ブロッコリー', say: 'ブロッコリー だ！', art: 'art/broccoli.webp', motion: 'bounce', sound: 'chime', face: 'right' },
  { key: 'teddy', names: ['teddy'], label: 'テディベア', say: 'テディベア だ！', art: 'art/teddy.webp', motion: 'bounce', sound: 'boing', face: 'right' },
  { key: 'soccer_ball', names: ['soccer ball'], label: 'サッカーボール', say: 'サッカーボール だ！', art: 'art/soccer_ball.webp', motion: 'bounce', sound: 'boing', face: 'right' },
  { key: 'teapot', names: ['teapot'], label: 'ティーポット', say: 'ティーポット だ！', art: 'art/teapot.webp', motion: 'bounce', sound: 'chime', face: 'right' },
  { key: 'acoustic_guitar', names: ['acoustic guitar'], label: 'ギター', say: 'ギター だ！', art: 'art/acoustic_guitar.webp', motion: 'bounce', sound: 'chime', face: 'right' },
  { key: 'piggy_bank', names: ['piggy bank'], label: 'ぶたの貯金箱', say: 'ぶたの貯金箱 だ！', art: 'art/piggy_bank.webp', motion: 'bounce', sound: 'boing', face: 'right' },
];
