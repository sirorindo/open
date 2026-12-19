# iPhoneを振ると、画面の剣が動く（つなぎ方くらべ）

一人称の画面に「剣だけ」が出ます。iPhone を剣のつかのように持って振ると、画面の剣が同じ向きに動きます。
**動き方は同じで、iPhone と画面のつなぎ方だけが違う 2 つの版**を作って、体験して比べるための試作です。

| | 版1「自前版」 | 版2「Firebase版」 |
| --- | --- | --- |
| 中継するもの | 自分のPC（小さなNode.jsサーバー） | Googleの Firebase（Realtime Database） |
| 通る道 | 家のWi-Fiの中だけ | インターネット経由（Googleのサーバーを一度通る） |
| 画面のページ | PCがその場で配る | GitHub Pages |
| 外から見えるか | 見えない（ルーターの設定を変えない限り家の外から届かない） | 通信はインターネット上を通る。ただし Google でログインした本人だけ読み書き可（ルールで制限） |
| 準備 | Node.js を入れる、証明書をiPhoneに入れる | Firebase の登録、ルールの設定 |
| 遅れ（めやす） | 数ms〜20msくらい | 50〜150msくらい（東京→シンガポールを往復）※実機で測る |

※ 遅れの数字はこの手元では本物のWi-Fi/Firebaseで測れていないので、ページ上の「往復◯ms」表示で実測してください。

## 使うもの
- 画面: PCのブラウザ（Chrome / Edge）。ThinkPad でも動きます。
- コントローラ: iPhone の Safari（iOS 13 以降。動きセンサーを使うので **https のページ** が必要）。
- 傾きは `DeviceOrientation`（alpha/beta/gamma）を使い、`common/orientation.js` で three.js の向きに直しています。

## 持ち方
画面をこちらに向けて、スマホを縦に持ちます。**スマホの上のふちが剣の先**です。立てて持つと剣も立ち、前に倒すと剣も前に倒れます。
正面がずれたら「正面をあわせる」を押す（画面側は C キーでも可）。ページを開いて最初のデータが来たときは自動で合わせます。

---

# 版1「自前版」の手順

> やること: ①Node.js を入れる ②ファイルを取ってくる ③サーバーを起動 ④iPhoneに証明書を入れる ⑤遊ぶ

### なぜ証明書がいるの？
iPhone の Safari は、動きセンサーを **https の安全なページ**にしか使わせません。家の中のPCに https をつけるには「証明書」が要ります。
このサーバーは、**自分専用の認証局**（この家の中の住所だけに証明書を出せるよう制限してあります）を自動でつくり、iPhone にそれを1回だけ入れる方式です。外に公開する必要がなく、アカウント登録も要りません。

### STEP 1 Node.js を入れる（PCで1回だけ）
Windows のスタート → 「PowerShell」を開いて次を貼って Enter:
```
winget install OpenJS.NodeJS.LTS
```
（入ったら PowerShell を一度閉じる。うまくいかないときは https://nodejs.org から LTS をダウンロードして入れる）

### STEP 2 ファイルを取ってくる
ブラウザで https://github.com/sirorindo/open/archive/refs/heads/claude/sword-shake.zip を開いてダウンロード → 右クリック「すべて展開」。
中の `open-claude-sword-shake\sword-shake\own\` が使うフォルダです。

### STEP 3 サーバーを起動
`own` フォルダの **start.bat** をダブルクリック。
- 初回は部品のダウンロードが入ります（1〜2分）。
- 「Windows セキュリティの重要な警告」が出たら、**「プライベート ネットワーク」だけにチェック**して「アクセスを許可する」。
- 黒い窓に3つのURLが出れば成功。この窓は遊んでいる間は閉じない。

### STEP 4 PC側の画面を開く
黒い窓の①のURL（`http://localhost:8080/own/viewer.html`）をブラウザで開く。剣が出ます。

### STEP 5 iPhone に証明書を入れる（1回だけ）
iPhone を **PCと同じWi-Fi** につなぐ（ゲストWi-Fiは不可）。
1. iPhone の Safari で、黒い窓の②のURL（`http://192.168.x.x:8080/ca.crt`）を開く →「許可」
2. 設定アプリ → いちばん上に「プロファイルがダウンロードされました」→ タップ →「インストール」
3. 設定 → 一般 → 情報 → いちばん下の「**証明書信頼設定**」→ `sword-shake home CA` を**オン**

### STEP 6 iPhone でコントローラを開く
Safari で黒い窓の③のURL（`https://192.168.x.x:8443/own/phone.html`）を開く →「はじめる」→ モーションの許可で「許可」。
上に「https: OK」、「往復◯ms」が出れば成功。振ると PC の剣が動きます。

### 後片付け
遊び終わったら 設定 → 一般 → VPNとデバイス管理 → `sword-shake home CA` → 「プロファイルを削除」。サーバーは黒い窓を閉じれば止まります。

### うまくいかないとき
- IPアドレスが違う/複数ある: start.bat を開く前に、PowerShellで `$env:LAN_IP="192.168.1.23"` を入れてから `node server.js`。
- 「接続はプライベートではありません」: STEP 5 の「証明書信頼設定」のオンを忘れている。
- つながらない: ルーターの「プライバシーセパレーター／AP分離」がオンだと、スマホ→PCが通らない。
- 別の方法（証明書を入れたくない場合）: Tailscale（無料・アカウント登録が要る）の `tailscale serve` を使うと、本物の https が家の外に公開せずに使えます。

---

# 版2「Firebase版」の手順

> やること: ①Firebase でプロジェクトをつくる（本人） ②設定を Claude に貼る ③ページを公開 ④遊ぶ
> ※ 公開（`open` の main に入れる）は、本人のOKが出てからやります。

### STEP 1 Firebase のプロジェクトをつくる
1. https://console.firebase.google.com を開き、いつものGoogleアカウントでログイン →「プロジェクトを作成」
2. 名前は `sword-shake`（何でもOK）。Googleアナリティクスは**オフ** →「プロジェクトを作成」
3. 料金プランは **Spark（無料）のまま**。クレジットカードは入れない。

### STEP 2 Googleログインを有効にする
左メニュー「構築」→「Authentication」→「始める」→「Sign-in method」→「Google」→ 有効にする → サポートメールを自分のアドレスにして「保存」。
次に「設定」タブ →「承認済みドメイン」→「ドメインを追加」→ `sirorindo.github.io`

### STEP 3 データベースをつくる
「構築」→「Realtime Database」→「データベースを作成」→ ロケーション **シンガポール（asia-southeast1）** → **ロックモード**で開始。

### STEP 4 本人だけが使えるルールを入れる
Realtime Database の「ルール」タブに下を貼って「公開」（`あなたのGmail` は自分のGoogleのメールアドレスに書き換える）:
```json
{
  "rules": {
    "swordShake": {
      ".read":  "auth != null && auth.token.email_verified === true && auth.token.email === 'あなたのGmail@gmail.com'",
      ".write": "auth != null && auth.token.email_verified === true && auth.token.email === 'あなたのGmail@gmail.com'"
    }
  }
}
```
これで、本人以外は読み書きできません（ページのコードが公開されていても安全）。

### STEP 5 設定を Claude に貼る
プロジェクトの設定（歯車）→「全般」→「マイアプリ」→ ウェブ（`</>`）→ ニックネーム `sword` →「アプリを登録」（Firebase Hosting はチェックしない）。
出てきた `firebaseConfig = { ... }` の中身（`apiKey` `authDomain` `databaseURL` `projectId` `appId`）を **チャットに貼る** → Claude が `firebase/firebase-config.js` に入れます。
（この設定は鍵ではなく「住所」なので、貼っても大丈夫です。）

### STEP 6 遊ぶ（公開後）
- PCのブラウザ: `https://sirorindo.github.io/open/sword-shake/firebase/viewer.html`
- iPhoneのSafari: `https://sirorindo.github.io/open/sword-shake/firebase/phone.html`
どちらも最初に「Googleでログイン」（同じアカウント）。iPhone は ログイン →「はじめる」→ 許可。

---

# 比べるときに見るところ
- **手間**: 版1は Node.js・ファイアウォール・証明書で10〜15分。版2は Firebase の登録で15〜20分（一度やれば以後はURLを開くだけ）。
- **遅れ**: iPhone側の「往復◯ms」の平均。片道は約半分。画面に絵が出るまでの描画の遅れ(約1〜2フレーム)は別。
- **送る回数**: 版1は最大120回/秒、版2は無料枠にやさしく30回/秒。PC側の「受信◯回/秒」と「間隔のばらつき」を見る。
- **外から見えるか**: 版1は家のWi-Fiの中だけ。版2はGoogleの先を通るが、本人のGoogleログイン以外は読み書き不可。
- **家の外でも使えるか**: 版1は使えない。版2は使える（遠くの人と共有も可能）。

# 剣の次のステップ（余力）
- スマホの加速度(`devicemotion`)を足すと「振った強さ」で技を出せる。
- Joy-Con 2 / DualShock 4 の見通しは `CONTROLLERS.md`。

---

# 実測の記録

- 2026-12-19 版1（自前版）: ThinkPad＋iPhone（家のWi-Fi）で動作。往復の平均 35ms（片道のめやす約17ms）、体感の違和感は少ない。企画書の合格ライン(50ms以下)内。
- 振った強さの技: しきい値 4 / 7.5 / 11（rad/s）。最初の 7/12/18 では出にくかったため下げた。まだ調整の余地あり（URLの `?t1=&t2=&t3=` で一時変更できる）。
- 版2（Firebase版）は未計測（Firebaseの作成待ち）。
