# SQAHIA PODCAST CMS アーキテクチャ

## 設計候補

- Editorial Broadcast Console（確率 0.06）：放送局の運行表と記事編集を組み合わせる。
- Dark Glass Operations（確率 0.08）：ダークネイビーの業務画面に、ガラス面とシアンの状態表示を置く。
- Signal Archive（確率 0.04）：音声波形と時系列ログを中心にした研究記録型UI。

採用は **Dark Glass Operations**。既存SQAHIA DigitalのDirectional SpectrumをCMS向けに反転し、制作現場の道具として読める管理画面にする。

## デザイン

### Design Movement
Modern CorporateとPremium Broadcastingを合わせた、放送設備の精度とソフトウェア業務画面の静けさを持つダーク・オペレーションUI。

### Core Principles
1. 状態を隠さず、未接続・下書き・公開・予約・エラーを同じ視覚言語で表示する。
2. 操作の主役は音声ファイルと公開判断。装飾は作業の邪魔をしない。
3. 作成・編集・公開・アーカイブを段階的に分け、破壊的操作は確認する。
4. PCを基準にしつつ、アップロードと再生確認はスマートフォンでも成立させる。

### Color Philosophy
背景はダークネイビーから黒へ落とし、白を情報の基準にする。シアンは再生・接続・公開の信号、控えめなパープルは予約・構想の状態、赤はエラーと危険操作だけに使う。既存サイトのブルー〜シアンのブランド接続を残し、CMSでは長時間作業に耐えるコントラストを優先する。

### Layout Paradigm
中央寄せのカード集積ではなく、左に運用ナビゲーション、中央に現在の作業面、右にステータスと次の操作を置く三層コンソール。モバイルではナビゲーションを上部の横スクロールとドロワーへ畳む。

### Signature Elements
- `LIVE / DRAFT / QUEUED / OFFLINE` の小さな放送信号ドット。
- 音声アップロードを示す細いシアンの進行レール。
- 既存SQAHIAの斜めスラッシュとグリッドを、ヘッダー・プレイヤー・RSSカードへ控えめに再利用する。

### Interaction Philosophy
管理者の意図しない公開や接続を避ける。MP3アップロードはユーザー操作で開始し、公開操作は保存とは別に確認する。初期状態、処理中、完了、失敗、未設定を常に言葉でも表示する。

### Animation
150〜220msのフェードと移動だけを使用し、アップロード進捗は実数値で表示する。再生信号の脈動は低振幅とし、`prefers-reduced-motion`では停止する。ボタンの押下や破壊的操作に過剰な演出を付けない。

### Typography System
見出しはDM Sans、本文はNoto Sans JP、識別子・ステータス・ファイル情報はDM Mono。画面タイトルは大きく、フォームラベルは小さく、値は十分な行間で表示する。

### Brand Essence
「音声を公開する人が、ファイルから配信記録まで一つの画面で管理できるSQAHIAの放送運用基盤」。人格は precise / calm / accountable。

### Brand Voice
見出し例：「公開を、判断できる状態へ。」
CTA例：「MP3をアップロードする」「公開内容を確認する」

### Wordmark & Logo
既存のSQAHIA Digitalロゴを維持し、CMSではロゴ横に `PODCAST CMS / CONTROL ROOM` のモノスペースラベルを添える。新しいロゴ画像は作らず、プロダクト名称は既存ブランドの子製品として扱う。

### Signature Brand Color
`#22D7DC`（broadcast cyan）。再生可能、アップロード中、公開済みの状態を示す専用色として使う。

## 技術構成

- Frontend: 既存React 19 + Wouter + Tailwind CSS 4。`PodcastPublicPage` と `PodcastCmsPage` を追加。
- Backend: 既存Expressを拡張。`/api/auth/*`、`/api/podcast/*`、`/podcast/rss/:slug` を同一サーバーで提供。
- Auth: Manus OAuth。サーバーでコード交換、`webdev_app_session`をHS256で検証し、管理者許可をサーバーで判定。
- Database: Managed MySQL。`podcast_shows`、`podcast_media`、`podcast_episodes`を追加。SQL migrationと起動時の安全な`CREATE TABLE IF NOT EXISTS`を併用する。
- Storage: Managed Storageのpresigned PUT。公開Podcast音声は`public/podcast/<uuid>.mp3`へ保存し、DBにはkeyとstable URLを保存する。
- RSS: 公開済みかつ公開日時が到来したエピソードをDBから読み、サーバーでRSS 2.0 XMLを生成する。
- S-AIR: 初期版では連携テーブルやライブ配信を作らず、将来の番組スケジュールAPIへ接続できるよう番組・エピソードの識別子と公開日時を安定化する。

## APIの境界

管理APIは認証必須。公開APIは公開番組と公開エピソードの取得、RSS、再生数のインクリメントだけ。音声本体はStorageのstable URLで配信し、CMSサーバーのメモリやローカルディスクを経由しない。

## 配備

WebdevのServer付き公開をCMSの実行環境とする。GitHub Pagesは既存の静的公式サイトのミラーであり、CMS APIの実行環境にはしない。将来GitHub PagesをCMSの公開入口にする場合は、別途Server付きホスティングまたは外部APIの接続を確定する。
