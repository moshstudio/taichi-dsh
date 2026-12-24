<h1 align="center">
  <img src="docs/images/readme-logo-black-rounded.svg" width="64" alt="太极-dsh" valign="middle" />
  太极-dsh
</h1>

<p align="center">
  <strong>太极-dsh</strong> は、陌上网络が DeepSeek Harness を基盤に維持しているクロスプラットフォームのデスクトップ Agent アプリケーションです。<br />
  公式サイト：<a href="https://moshangwangluo.com">moshangwangluo.com</a> ·
  ソース：<a href="https://github.com/moshstudio/taichi-dsh">github.com/moshstudio/taichi-dsh</a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a> · <a href="README.ru.md">Русский</a> · <a href="README.es.md">Español</a> · <a href="README.pt.md">Português</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="ライセンス: MIT" src="https://img.shields.io/badge/License-MIT-171513.svg" /></a>
  <img alt="macOS" src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-171513.svg" />
  <img alt="Windows" src="https://img.shields.io/badge/Windows-x64-171513.svg" />
</p>

DeepSeek Harness を基盤に、アカウントとモデルゲートウェイ、プラグインマーケット、画像・動画生成、Word / Excel / PPT テンプレート、ウェブ検索、起動復旧、ワークベンチを内蔵しています。

## ダウンロードと更新

インストール済みの macOS と Windows は自動的に更新を確認します。リリースは、まず一部のインストールへ段階的に配信してから全体へ広げることができます。

Windows は同意後にインストーラーをダウンロードして再起動します。macOS は対応するインストーラーのダウンロードリンクを開き、アプリ内では置き換えません。公開済みインストーラーは [GitHub Releases](https://github.com/moshstudio/taichi-dsh/releases) にも添付されます。不具合と貢献は [Issues](https://github.com/moshstudio/taichi-dsh/issues) を使ってください。

## 太极-dsh が追加する機能

DeepSeek Harness は Agent Runtime、Web UI、基本的なモデル接続を提供します。太极-dsh は次を内蔵します。

- **アカウントとモデルゲートウェイ**：太极アカウントでモデルゲートウェイへ接続します。公式アカウントページは使いません。
- **プラグインマーケット**：内蔵の `taichi-dshmarket` でプラグインを閲覧、インストール、更新、有効化・無効化します。カタログは太极ゲートウェイが提供します。上流の [dsh-market](https://github.com/dsh-market/dsh-market) v1.77.1 を改変したもので、コミュニティの同系パッケージと併用できます。
- **画像と動画**：文生図、図生図、文生動画、図生動画に加え、無限キャンバス、ギャラリー、プロンプトテンプレート、EC セット、着せ替え。
- **ウェブ検索**：太极ゲートウェイ経由の検索と取得。
- **Office テンプレート**：Word の原生テンプレート、Excel のサンプルブック、編集可能な PPT テンプレートと業務スキルで DOCX、XLSX、PPTX を作成。Python と Office 処理用依存関係を同梱。
- **障害復旧**：起動とフロントエンドの診断、ガイド付き復旧、セーフモード、修復 Agent。セッションと設定の保持を優先します。
- **ワークベンチ**：マーケット導入またはローカルインポートでアプリを閲覧・インストール・起動し、Harness の会話を再利用。
- **Preset の移行**：[`.dshpreset` パッケージ](docs/preset-packages.md)でインポート・エクスポートし、競合チェックと信頼性の警告を出します。
- **スマートフォン接続**：サイドバーからペアリングし、LAN または任意の公開トンネルでセッションを継続。
- **ネイティブ体験**：Harness の起動・終了、OS のディレクトリ選択、メニューとウィンドウ、更新時のデータ保持、自動更新確認。

## Office スイート

Word、Excel、PPT の制作モードでテンプレートと材料を指定すると、Agent が編集可能なファイルを作成します。

- **Word**：原生テンプレートのレイアウトとスタイルを保ち、通知、議事録、報告書などを DOCX で出力。
- **Excel**：サンプルブックを基にデータ、分析、グラフをまとめ、XLSX で出力。
- **PPT**：内蔵 **16 テンプレート、192 レイアウト**。編集可能な PPTX と個人テンプレートのインポートに対応。内蔵プレビューは英語で、中国語のソースも同梱します。プレビュー言語は出力言語を決めません。

Python と Office 処理用依存関係を同梱しているため、別の実行環境は不要です。PPT テンプレートモードの自動指示は、現在のセッションで有効なときだけ適用されます。セーフモードでは Office と PPT を読み込みません。

## ワークベンチ

業務向けの操作画面と Agent の会話を組み合わせ、チャットだけではない作業入口を提供します。

マーケットで閲覧、お気に入り、インストールするか、ローカル開発したワークベンチをインポートします。業務画面と関連する会話で作業し、導入または更新後は案内に従って再起動します。削除しても既存のセッションとプロジェクトファイルは残ります。

## スマートフォン接続

サイドバーを広げ、「スマートフォンを接続」からペアリングページを開き、QR コードを読み取ります。接続後は同じ位置が「スマートフォン接続を管理」になります。Windows ではタイトルバーの「アプリケーション」メニューから「スマートフォンを接続…」も選べます。macOS の「太极-dsh」メニューにはこの項目がありません。

- Wi-Fi では読み取るだけで接続できます。
- インターネットトンネルでは、パソコンに表示される 6 桁のパスワードも入力します。既定は 5 分間メモリ上だけの一時パスワードです。接続画面で同意した場合だけ、長期間のパスワードを作ります。

Harness 自体は常にランダムな `127.0.0.1` ポートで動作します。スマートフォンアクセスは別のペアリング Bridge が提供します。Cloudflare Quick Tunnel が通常の長時間経路です。無料の Pinggy は Cloudflare が使えない場合（中国本土など）の予備で、約 60 分で失効します。デスクトップ側で切断すると、スマートフォンのセッションも失効します。

Cloudflare の起動に失敗すると Pinggy を試します。Cloudflare のリンクが表示されてもスマートフォンで開けない場合は、「**Can’t open? Try another link**」で Pinggy に切り替えます。

## セーフモードと復旧

サードパーティープラグインが起動や表示を妨げる場合、太极-dsh は Runtime とフロントエンドの証拠から関連プラグインを特定し、ガイド付き復旧を開きます。

macOS では「太极-dsh」メニューの「セーフモードで再起動…」を選びます。Windows ではタイトルバーの「アプリケーション」メニューから同じ項目を選びます。セーフモードはサードパーティープラグインを一時的に止め、Agent、セッション、モデル設定、ワークスペースは残します。管理画面で問題のプラグインを無効にし、通常モードで再起動して確認できます。無効化してもプラグインとユーザーデータは削除されず、後から再度有効にできます。

復旧画面は互換性のある更新を確認します。利用可能なら個別に更新でき、セーフモードでは一括更新もできます。

通常画面を開けない場合は `--safe-mode` を指定します。macOS の例：

```sh
open -a "太极-dsh" --args --safe-mode
```

## ローカルデータとセキュリティ

- セッションと設定はローカルのユーザーデータに保存され、アプリ更新後も保持されます。
- 内蔵サイドバーブラウザーはアプリ権限から隔離され、通常の外部リンクはシステムブラウザーで開きます。
- スマートフォンは QR コードでペアリングします。インターネット接続ではパソコンに表示されるパスワードも必要です。
- Agent のファイル操作とコマンド実行には権限制御があります。重要な操作は慎重に承認し、信頼できるプラグインだけを導入してください。

## 対応プラットフォーム

現在のインストーラーはコード署名されていません。Windows は Authenticode を検証しません。完全性は HTTPS と generic feed の sha512 に依存します。

| プラットフォーム    | 配布形式              | 状態               |
| ------------------- | --------------------- | ------------------ |
| macOS Apple Silicon | DMG/ZIP               | 対応               |
| macOS Intel         | DMG/ZIP               | 対応               |
| Windows x64         | NSIS インストーラー   | 対応               |
| Windows ARM64       | —                     | 未対応             |
| Linux x64           | deb、ローカル資格確認 | 正式リリース対象外 |

Harness には対象プラットフォームのネイティブ依存関係が含まれるため、各インストーラーは対応する OS とアーキテクチャ上でビルドされます。Linux では自動更新とアプリケーションのロールバックは現在使えません。

## 開発とアーキテクチャ

- [開発ガイド](docs/development.md) — セットアップ、検証、パッチ保守、ネイティブパッケージング
- [アーキテクチャ](docs/architecture.md) — Runtime、データ、セキュリティ、復旧、スマートフォン接続、更新
- [リリース手順](docs/release-runbook.md) — 署名と公開の管理
- [Preset パッケージ形式](docs/preset-packages.md) — ポータブル Agent Preset の仕様

変更を提出する前に `npm test`、`npm run typecheck`、`npm run build` を実行し、影響する実際の操作も確認してください。Issue、ログ、スクリーンショット、テストデータに本物の API キーを含めないでください。

## ライセンス

太极-dsh は [MIT License](LICENSE) で公開され、陌上网络が維持しています。

DeepSeek Harness とその依存関係には、それぞれの上流ライセンスと商標ポリシーが適用されます。
