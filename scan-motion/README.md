# うつして うごかそう（映すだけで判定 → Colab の絵が動く 試作）

iPad のカメラ映像のまんなかの枠にミニカーを映すと、MobileNet（ブラウザ内）が見続けて判定し、
当たった時点で自動的に Colab で作った絵（背景を抜いたもの）が映像の上に出てきて動く。撮影ボタンはない。

- 消防車（絵は左向き）：右から走ってきて止まり、2回はずんで、左へ走り去る。サイレンの音
- 新幹線（絵は右手前向き）：奥から大きくなって近づき、ゴトゴト揺れて、右へ駆け抜ける。風の音
- 判定：MobileNet v2（1.0, 224）を `model/` に同梱（重み4ファイルをつないで base64 にした `weights.txt`）。tfjs 4.22.0 / mobilenet 2.1.1 は CDN で版固定。映像は iPad の外に出ない
- 当たりの基準：`index.html` の `TARGETS`（上位3つの `fire engine` / `bullet train` が 25% 以上を2回続けて）。出したあと、一度どけるまで同じものは出ない
- 絵：`art/` の PNG／WebP（`fire.png`・`train.png` と、画像生成でつくった `*.webp`、なぞの物質 `mystery.webp`）。動きは drive／rush／fly／dig／float／hop／bounce／wobble、音は siren／wind／propeller／engine／wave／boing／chime。絵がない項目は、スキャン中の候補の文字が文字化けして浮かぶ（items.js に行を足すと読めるようになる）。fire.png・train.png は Colab で作った背景なしの絵（/mnt/project-files/illust-gen/fire-engine.png・shinkansen.png）。差し替えるときは同じ名前で置き換える
- 動き方は `MOTION`（キーフレーム）で調整
- ライブ（映すだけで自動）は https のページで動く。claude.ai のページではカメラ映像が使えないので「しゃしんで うつす」に切り替わる（写真を選ぶと自動で判定）
- 右下「おとな用」：いま判定中の上位3つ、記録、判定なしで動かすボタン

確認（2026-12-06、PC の Chrome、偽のカメラ映像に Colab の消防車の絵）：映すだけで fire engine 31% で自動判定 → 絵が動くことを確認。トミカでは未確認。

- スキャン前の見はり：カメラ映像を常に判定し、3秒の移動平均が50%以上（絵がある項目）で「なにか いるぞ！」のアラート（30%を下回るまで再アラートしない）。その絵をまだ出したことがなければ特殊アラート。出したことの記録は端末の localStorage `scanMotion.seen`（50%以上で絵が出た項目）。判定の間は判定時間の1.5倍（0.3〜0.7秒）。おとな用の画面で試せる・記録を消せる。
