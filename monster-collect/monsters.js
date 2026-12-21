// 108体の表（build で生成。絵は art/<key>.webp、図鑑用の小さい絵は art/thumb/<key>.webp）
// fam: 族（1つ=単タイプ、2つ=複合） tier: 段階（1〜3）
window.FAMILIES=[{"id": "kemono", "name": "ケモノ"}, {"id": "tsubasa", "name": "ツバサ"}, {"id": "mizu", "name": "ミズ"}, {"id": "machine", "name": "マシン"}, {"id": "golem", "name": "ゴーレム"}, {"id": "tsukumo", "name": "ツクモ"}, {"id": "kakuto", "name": "カクトウ"}, {"id": "akuma", "name": "アクマ"}];
window.MONSTERS=[
{
"key": "kemono1-moforoko",
"name": "モフコロ",
"fam": [
"kemono"
],
"tier": 1
},
{
"key": "kemono2-tsunorabi",
"name": "ツノラビ",
"fam": [
"kemono"
],
"tier": 2
},
{
"key": "kemono3-gaobea",
"name": "ガオベア",
"fam": [
"kemono"
],
"tier": 3
},
{
"key": "tsubasa1-tenton",
"name": "マルテン",
"fam": [
"tsubasa"
],
"tier": 1
},
{
"key": "tsubasa2-hayatebame",
"name": "ハヤテバメ",
"fam": [
"tsubasa"
],
"tier": 2
},
{
"key": "tsubasa3-yoroitaka",
"name": "ヨロイタカ",
"fam": [
"tsubasa"
],
"tier": 3
},
{
"key": "mizu1-awappu",
"name": "アワップ",
"fam": [
"mizu"
],
"tier": 1
},
{
"key": "mizu2-yoroigani",
"name": "ヨロイガニ",
"fam": [
"mizu"
],
"tier": 2
},
{
"key": "mizu3-uminonushi",
"name": "ウミノヌシ",
"fam": [
"mizu"
],
"tier": 3
},
{
"key": "machine1-bolton",
"name": "ボルトン",
"fam": [
"machine"
],
"tier": 1
},
{
"key": "machine2-geardon",
"name": "ギアドン",
"fam": [
"machine"
],
"tier": 2
},
{
"key": "machine3-enjion",
"name": "エンジオン",
"fam": [
"machine"
],
"tier": 3
},
{
"key": "golem1-cushomu",
"name": "クッショム",
"fam": [
"golem"
],
"tier": 1
},
{
"key": "golem2-tansugarudo",
"name": "タンスガルド",
"fam": [
"golem"
],
"tier": 2
},
{
"key": "golem3-goureizo",
"name": "ゴウレイゾウ",
"fam": [
"golem"
],
"tier": 3
},
{
"key": "tsukumo1-karakasan",
"name": "カラカサン",
"fam": [
"tsukumo"
],
"tier": 1
},
{
"key": "tsukumo2-chochinbo",
"name": "チョウチンボウ",
"fam": [
"tsukumo"
],
"tier": 2
},
{
"key": "tsukumo3-setodaisho",
"name": "セトダイショウ",
"fam": [
"tsukumo"
],
"tier": 3
},
{
"key": "kakuto1-hachimakid",
"name": "ハチマキッド",
"fam": [
"kakuto"
],
"tier": 1
},
{
"key": "kakuto2-dosukoron",
"name": "ドスコロン",
"fam": [
"kakuto"
],
"tier": 2
},
{
"key": "kakuto3-champione",
"name": "チャンピオーン",
"fam": [
"kakuto"
],
"tier": 3
},
{
"key": "akuma1-perorin",
"name": "ペロリン",
"fam": [
"akuma"
],
"tier": 1
},
{
"key": "akuma2-macaroad",
"name": "マカロード",
"fam": [
"akuma"
],
"tier": 2
},
{
"key": "akuma3-granparfait",
"name": "グランパフェ",
"fam": [
"akuma"
],
"tier": 3
},
{
"key": "c01-1-musasan",
"name": "ムササン",
"fam": [
"kemono",
"tsubasa"
],
"tier": 1,
"note": "膜を広げて滑空する、ふわふわのムササビ"
},
{
"key": "c01-2-hanepony",
"name": "ハネポニー",
"fam": [
"kemono",
"tsubasa"
],
"tier": 2,
"note": "背中に小さな翼のある子馬。跳ねながら低く飛ぶ"
},
{
"key": "c01-3-gaowashi",
"name": "ガオワシ",
"fam": [
"kemono",
"tsubasa"
],
"tier": 3,
"note": "鷲の頭と翼、ライオンの体の大きな獣。空から飛びかかる"
},
{
"key": "c02-1-rakkoro",
"name": "ラッコロ",
"fam": [
"kemono",
"mizu"
],
"tier": 1,
"note": "おなかに貝をのせて浮かぶラッコ"
},
{
"key": "c02-2-ashikan",
"name": "アシカン",
"fam": [
"kemono",
"mizu"
],
"tier": 2,
"note": "鼻の上でボールを回す、芸達者なアシカ"
},
{
"key": "c02-3-namijishi",
"name": "ナミジシ",
"fam": [
"kemono",
"mizu"
],
"tier": 3,
"note": "波がたてがみになった海の獅子。吠えると大波が立つ"
},
{
"key": "c03-1-wanboruto",
"name": "ワンボルト",
"fam": [
"kemono",
"machine"
],
"tier": 1,
"note": "たれ耳としっぽのアンテナの子犬ロボ"
},
{
"key": "c03-2-kikantora",
"name": "キカントラ",
"fam": [
"kemono",
"machine"
],
"tier": 2,
"note": "蒸気機関車の体のトラ。煙突から湯気を吹いて走る"
},
{
"key": "c03-3-saitanku",
"name": "サイタンク",
"fam": [
"kemono",
"machine"
],
"tier": 3,
"note": "戦車の体と大きな角のサイ。キャタピラで突進する"
},
{
"key": "c04-1-inugoyan",
"name": "イヌゴヤン",
"fam": [
"kemono",
"golem"
],
"tier": 1,
"note": "屋根を帽子のようにかぶった犬小屋"
},
{
"key": "c04-2-kokeinoshi",
"name": "コケイノシ",
"fam": [
"kemono",
"golem"
],
"tier": 2,
"note": "牙が石、背中に苔の生えたイノシシ"
},
{
"key": "c04-3-iwaou",
"name": "イワオウ",
"fam": [
"kemono",
"golem"
],
"tier": 3,
"note": "肩と背中が岩山の大きなゴリラ。胸をたたくと地面が揺れる"
},
{
"key": "c05-1-happapon",
"name": "ハッパポン",
"fam": [
"kemono",
"tsukumo"
],
"tier": 1,
"note": "頭に葉っぱをのせた子だぬき。化けていたずらする"
},
{
"key": "c05-2-nekomatan",
"name": "ネコマタン",
"fam": [
"kemono",
"tsukumo"
],
"tier": 2,
"note": "しっぽが二股の猫又。夜は火の玉を連れて歩く"
},
{
"key": "c05-3-kokonobi",
"name": "ココノビ",
"fam": [
"kemono",
"tsukumo"
],
"tier": 3,
"note": "九本のしっぽの白い狐。しっぽごとに狐火がともる"
},
{
"key": "c06-1-bokuru",
"name": "ボクルー",
"fam": [
"kemono",
"kakuto"
],
"tier": 1,
"note": "ボクシンググローブのカンガルー"
},
{
"key": "c06-2-modasshu",
"name": "モーダッシュ",
"fam": [
"kemono",
"kakuto"
],
"tier": 2,
"note": "前かきしてから角で突進する闘牛"
},
{
"key": "c06-3-toranokobushi",
"name": "トラノコブシ",
"fam": [
"kemono",
"kakuto"
],
"tier": 3,
"note": "黒帯をしめた虎の拳法家。素早い突きと蹴り"
},
{
"key": "c07-1-gumibea",
"name": "グミベア",
"fam": [
"kemono",
"akuma"
],
"tier": 1,
"note": "半透明のグミの体に、小さな角とこうもりの羽のクマ"
},
{
"key": "c07-2-mokoame",
"name": "モコアメ",
"fam": [
"kemono",
"akuma"
],
"tier": 2,
"note": "綿あめの毛をした羊の小悪魔。毛をちぎって食べさせ、相手を眠くさせる"
},
{
"key": "c07-3-sangaruru",
"name": "サンガルル",
"fam": [
"kemono",
"akuma"
],
"tier": 3,
"note": "3つの頭を持つ魔界の番犬の王。3つの声で吠える。ケルベロスがモチーフ"
},
{
"key": "c08-1-pukagaa",
"name": "プカガー",
"fam": [
"tsubasa",
"mizu"
],
"tier": 1,
"note": "お風呂に浮かぶアヒル。くちばしから水鉄砲"
},
{
"key": "c08-2-suberin",
"name": "スベリン",
"fam": [
"tsubasa",
"mizu"
],
"tier": 2,
"note": "おなかで氷の上をすべるペンギン"
},
{
"key": "c08-3-mizuchiryu",
"name": "ミズチリュウ",
"fam": [
"tsubasa",
"mizu"
],
"tier": 3,
"note": "ひれが翼になった水の龍。雲の上を泳ぎ、雨を降らせる"
},
{
"key": "c09-1-bundoron",
"name": "ブンドロン",
"fam": [
"tsubasa",
"machine"
],
"tier": 1,
"note": "4つのプロペラで飛ぶ丸い目のドローン"
},
{
"key": "c09-2-perachun",
"name": "ペラチュン",
"fam": [
"tsubasa",
"machine"
],
"tier": 2,
"note": "翼がプロペラの小鳥の飛行機"
},
{
"key": "c09-3-jettaka",
"name": "ジェッタカ",
"fam": [
"tsubasa",
"machine"
],
"tier": 3,
"note": "ジェット機の翼とエンジンを持つ鷲。音より速く飛ぶ"
},
{
"key": "c10-1-senpuu",
"name": "センプウ",
"fam": [
"tsubasa",
"golem"
],
"tier": 1,
"note": "羽根の顔が回る扇風機"
},
{
"key": "c10-2-ishibasa",
"name": "イシバサ",
"fam": [
"tsubasa",
"golem"
],
"tier": 2,
"note": "翼のある石像のガーゴイル。屋根から家を見張る"
},
{
"key": "c10-3-soranokami",
"name": "ソラノカミ",
"fam": [
"tsubasa",
"golem"
],
"tier": 3,
"note": "岩の翼で空を飛ぶ石の巨人。胸の宝石から光を放つ。古代遺跡の石像らしい姿"
},
{
"key": "c11-1-orizun",
"name": "オリヅン",
"fam": [
"tsubasa",
"tsukumo"
],
"tier": 1,
"note": "命を持って羽ばたく折り鶴"
},
{
"key": "c11-2-konohatengu",
"name": "コノハテング",
"fam": [
"tsubasa",
"tsukumo"
],
"tier": 2,
"note": "葉っぱのうちわで風を起こす子天狗"
},
{
"key": "c11-3-daitengu",
"name": "ダイテング",
"fam": [
"tsubasa",
"tsukumo"
],
"tier": 3,
"note": "赤い顔と長い鼻、大きな翼の大天狗。うちわ一振りで嵐"
},
{
"key": "c12-1-shatora",
"name": "シャトラ",
"fam": [
"tsubasa",
"kakuto"
],
"tier": 1,
"note": "シャトルの羽を持つ小鳥"
},
{
"key": "c12-2-tsuruken",
"name": "ツルケン",
"fam": [
"tsubasa",
"kakuto"
],
"tier": 2,
"note": "片足で構える鶴の拳法家"
},
{
"key": "c12-3-luchabasa",
"name": "ルチャバサ",
"fam": [
"tsubasa",
"kakuto"
],
"tier": 3,
"note": "マントのような翼の鷹のプロレスラー。空から飛び技"
},
{
"key": "c13-1-rapparu",
"name": "ラッパル",
"fam": [
"tsubasa",
"akuma"
],
"tier": 1,
"note": "おもちゃのラッパを持つ小さな白い天使"
},
{
"key": "c13-2-katahaneru",
"name": "カタハネル",
"fam": [
"tsubasa",
"akuma"
],
"tier": 2,
"note": "片方の翼が黒くなりかけた天使。黒い竪琴を弾く"
},
{
"key": "c13-3-lushifon",
"name": "ルシフォン",
"fam": [
"tsubasa",
"akuma"
],
"tier": 3,
"note": "黒い6枚の翼の、天から落ちた天使。黒いラッパで空を暗くする"
},
{
"key": "c14-1-mizudeppon",
"name": "ミズデッポン",
"fam": [
"mizu",
"machine"
],
"tier": 1,
"note": "手足と目がついた水鉄砲"
},
{
"key": "c14-2-mogurin",
"name": "モグリン",
"fam": [
"mizu",
"machine"
],
"tier": 2,
"note": "丸い窓の目の小さな潜水艦"
},
{
"key": "c14-3-kaiteiou",
"name": "カイテイオー",
"fam": [
"mizu",
"machine"
],
"tier": 3,
"note": "クジラの形の巨大な潜水艦ロボ。金属の機械らしい見た目"
},
{
"key": "c15-1-zabudon",
"name": "ザブドン",
"fam": [
"mizu",
"golem"
],
"tier": 1,
"note": "ぐるぐる回るお腹の洗濯機"
},
{
"key": "c15-2-sangoron",
"name": "サンゴロン",
"fam": [
"mizu",
"golem"
],
"tier": 2,
"note": "甲羅がサンゴの岩になったカメ"
},
{
"key": "c15-3-takigami",
"name": "タキガミ",
"fam": [
"mizu",
"golem"
],
"tier": 3,
"note": "岩の体から滝が流れ落ちる巨人。水で攻撃をはね返す"
},
{
"key": "c16-1-jouron",
"name": "ジョウロン",
"fam": [
"mizu",
"tsukumo"
],
"tier": 1,
"note": "口から雨をまく、じょうろの付喪神"
},
{
"key": "c16-2-kappappa",
"name": "カッパッパ",
"fam": [
"mizu",
"tsukumo"
],
"tier": 2,
"note": "頭のお皿が光る、いたずら好きの河童"
},
{
"key": "c16-3-umibouzu",
"name": "ウミボウズ",
"fam": [
"mizu",
"tsukumo"
],
"tier": 3,
"note": "海から影の頭を出す海坊主。大波を起こす"
},
{
"key": "c17-1-goguruke",
"name": "ゴーグルケロ",
"fam": [
"mizu",
"kakuto"
],
"tier": 1,
"note": "ゴーグルをつけたカエル。強い足でキック"
},
{
"key": "c17-2-keromaru",
"name": "ケロベエ",
"fam": [
"mizu",
"kakuto"
],
"tier": 2,
"note": "水の刀を背負った、修行中のカエルの剣士"
},
{
"key": "c17-3-hisamemaru",
"name": "ヒサメマル",
"fam": [
"mizu",
"kakuto"
],
"tier": 3,
"note": "氷の刀を持つ、凛とした青い髪の侍。水を凍らせて斬る"
},
{
"key": "c18-1-taiyakki",
"name": "タイヤッキ",
"fam": [
"mizu",
"akuma"
],
"tier": 1,
"note": "しっぽをぱたぱたさせるたいやき"
},
{
"key": "c18-2-zerikurage",
"name": "ゼリクラゲ",
"fam": [
"mizu",
"akuma"
],
"tier": 2,
"note": "ゼリーでできたクラゲ。触るとしびれる"
},
{
"key": "c18-3-seirena",
"name": "セイレナ",
"fam": [
"mizu",
"akuma"
],
"tier": 3,
"note": "貝の竪琴を弾く海の魔女。歌声で眠らせる"
},
{
"key": "c19-1-reizokon",
"name": "レイゾウコン",
"fam": [
"machine",
"golem"
],
"tier": 1,
"note": "扉の口から冷気を吹く冷蔵庫"
},
{
"key": "c19-2-haganeiwa",
"name": "ハガネイワ",
"fam": [
"machine",
"golem"
],
"tier": 2,
"note": "岩の体に鉄板と歯車を打ちつけたゴーレム"
},
{
"key": "c19-3-yousaiou",
"name": "ヨウサイオー",
"fam": [
"machine",
"golem"
],
"tier": 3,
"note": "背中に大砲と塔をのせて歩く、巨大な城のロボ"
},
{
"key": "c20-1-rajion",
"name": "ラジオン",
"fam": [
"machine",
"tsukumo"
],
"tier": 1,
"note": "アンテナの角の古いラジオの付喪神"
},
{
"key": "c20-2-karakurin",
"name": "カラクリン",
"fam": [
"machine",
"tsukumo"
],
"tier": 2,
"note": "お茶を運ぶからくり人形"
},
{
"key": "c20-3-karakurioni",
"name": "カラクリオニ",
"fam": [
"machine",
"tsukumo"
],
"tier": 3,
"note": "歯車と木の巨大なからくりの鬼。腕が組み変わる"
},
{
"key": "c21-1-pedarun",
"name": "ペダルン",
"fam": [
"machine",
"kakuto"
],
"tier": 1,
"note": "ハンドルが角の自転車。こいで体当たり"
},
{
"key": "c21-2-nakkurubo",
"name": "ナックルボ",
"fam": [
"machine",
"kakuto"
],
"tier": 2,
"note": "両手が大きなグローブのボクシングロボ"
},
{
"key": "c21-3-goukenou",
"name": "ゴウケンオー",
"fam": [
"machine",
"kakuto"
],
"tier": 3,
"note": "胸にエンジンの炎が燃える巨大格闘ロボ。ロケットパンチ"
},
{
"key": "c22-1-orugon",
"name": "オルゴン",
"fam": [
"machine",
"akuma"
],
"tier": 1,
"note": "ふたを開けると踊り出すオルゴール"
},
{
"key": "c22-2-jukudebi",
"name": "ジュークデビ",
"fam": [
"machine",
"akuma"
],
"tier": 2,
"note": "体がジュークボックスの悪魔。曲ごとに技が変わる"
},
{
"key": "c22-3-hagurumashin",
"name": "ハグルマシン",
"fam": [
"machine",
"akuma"
],
"tier": 3,
"note": "巨大な歯車の輪を背負い、空から舞台に降りる機械じかけの神"
},
{
"key": "c23-1-kyoudaiin",
"name": "キョウダイン",
"fam": [
"golem",
"tsukumo"
],
"tier": 1,
"note": "古い鏡台の付喪神"
},
{
"key": "c23-2-nurikabe",
"name": "ヌリカベン",
"fam": [
"golem",
"tsukumo"
],
"tier": 2,
"note": "道をふさぐ石の壁の妖怪ぬりかべ"
},
{
"key": "c23-3-daidaran",
"name": "ダイダラン",
"fam": [
"golem",
"tsukumo"
],
"tier": 3,
"note": "山をまたぐ巨人の妖怪だいだらぼっち"
},
{
"key": "c24-1-chabugaeshi",
"name": "チャブガエシ",
"fam": [
"golem",
"kakuto"
],
"tier": 1,
"note": "怒るとひっくり返るちゃぶ台"
},
{
"key": "c24-2-iwazeki",
"name": "イワゼキ",
"fam": [
"golem",
"kakuto"
],
"tier": 2,
"note": "岩の体の力士。ドスコロンと区別するため岩をはっきり見せる"
},
{
"key": "c24-3-niougan",
"name": "ニオウガン",
"fam": [
"golem",
"kakuto"
],
"tier": 3,
"note": "動き出した仁王像の、石の拳法家"
},
{
"key": "c25-1-pianodon",
"name": "ピアノドン",
"fam": [
"golem",
"akuma"
],
"tier": 1,
"note": "鍵盤の歯で笑うピアノ"
},
{
"key": "c25-2-chokogoren",
"name": "チョコゴーレン",
"fam": [
"golem",
"akuma"
],
"tier": 2,
"note": "板チョコの岩のゴーレム。溶けやすいのが弱点"
},
{
"key": "c25-3-yougamma",
"name": "ヨウガンマ",
"fam": [
"golem",
"akuma"
],
"tier": 3,
"note": "黒い岩の割れ目から溶岩が光る炎の魔人ゴーレム"
},
{
"key": "c26-1-kendaman",
"name": "ケンダマン",
"fam": [
"tsukumo",
"kakuto"
],
"tier": 1,
"note": "玉を振り回して戦うけん玉の付喪神"
},
{
"key": "c26-2-kooniboh",
"name": "コオニボウ",
"fam": [
"tsukumo",
"kakuto"
],
"tier": 2,
"note": "小さな金棒をかついだ子鬼"
},
{
"key": "c26-3-onigashira",
"name": "オニガシラ",
"fam": [
"tsukumo",
"kakuto"
],
"tier": 3,
"note": "大きな金棒を持つ鬼の大将"
},
{
"key": "c27-1-dendenn",
"name": "デンデン",
"fam": [
"tsukumo",
"akuma"
],
"tier": 1,
"note": "頭の太鼓を鳴らす付喪神"
},
{
"key": "c27-2-kaminariko",
"name": "カミナリコ",
"fam": [
"tsukumo",
"akuma"
],
"tier": 2,
"note": "小さな太鼓の輪を背負った子どもの雷様"
},
{
"key": "c27-3-narikami",
"name": "ナリカミ",
"fam": [
"tsukumo",
"akuma"
],
"tier": 3,
"note": "太鼓の輪を打ち鳴らして雷を落とす雷神"
},
{
"key": "c28-1-pippii",
"name": "ホイッスン",
"fam": [
"kakuto",
"akuma"
],
"tier": 1,
"note": "審判の笛の体。鳴らすと相手が一瞬止まる"
},
{
"key": "c28-2-ouendebi",
"name": "オウエンデビ",
"fam": [
"kakuto",
"akuma"
],
"tier": 2,
"note": "学ランとメガホンの応援団の小悪魔"
},
{
"key": "c28-3-butouou",
"name": "ブトウオウ",
"fam": [
"kakuto",
"akuma"
],
"tier": 3,
"note": "6本の腕で踊りながら戦う魔界の王。小さな太鼓で踊りが速くなる"
}
];
