# MV RHYTHM — GitHub Pages版

## できること
- YouTube Data APIで曲名・アーティスト名をページ内検索
- 検索結果の動画をページ内プレイヤーで再生
- ランダム位置に縮小リングを出す音ゲー
- スコア、コンボ、正確率、テンポ・難易度設定
- AI・バックエンドサーバー不要（静的HTML）

## 公開手順（GitHub Pages）
1. GitHubにログインし、新しいPublicリポジトリを作成（例 `mv-rhythm`）。
2. このZIPを解凍し、`index.html` と `README.md` をリポジトリ直下にアップロードしてCommit。
3. リポジトリの **Settings → Pages** を開く。
4. Build and deployment の Source を **Deploy from a branch**、Branch を **main**、Folder を **/(root)** にして Save。
5. 数分後に表示される `https://ユーザー名.github.io/mv-rhythm/` を開く。

## YouTube Data APIキーの準備
ページ内検索にはYouTube Data API v3のキーが必要です（無料枠の割当あり。Google側の条件・割当は変更される場合があります）。

1. Google Cloud Consoleでプロジェクトを作成または選択。
2. **YouTube Data API v3** を有効化。
3. APIキーを作成。
4. 可能ならキーにHTTPリファラー制限を設定し、公開後のGitHub Pagesのドメイン（例 `https://ユーザー名.github.io/*`）だけを許可。
5. API制限も **YouTube Data API v3** のみにする。
6. 公開したページでAPIキーを入力し「キーを保存」。以後、そのブラウザに保存されます。

重要：
- APIキーはブラウザからYouTube APIへ直接送信されるため、完全な秘密情報ではありません。必ずHTTPリファラー制限とAPI制限を設定してください。
- キーをHTMLに埋め込んでいません。利用者が自分のキーを設定する方式です。
- APIキーを設定しなくても、ゲーム画面自体は動作します。
- GitHub Pagesは公開サイトです。個人情報や秘密情報をリポジトリに置かないでください。

## 動画が再生できない場合
YouTube側が埋め込みを禁止している動画、年齢制限・地域制限などがある動画は再生できないことがあります。別の動画を選んでください。

## 現在の音ゲー仕様
譜面は設定BPMから一定間隔でターゲットを生成するプロトタイプです。動画の実際の音声波形・ビートを解析しているわけではありません。YouTubeプレイヤーの音声と完全同期する機能は次の開発段階です。
