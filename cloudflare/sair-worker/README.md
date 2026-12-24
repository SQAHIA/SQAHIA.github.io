# S-AIR Podcast API (Cloudflare Worker + D1 + GitHub Releases)

- 音声はリポジトリのRelease `sair-audio` に保存し、Workerが中継して配信する（Range・CORS対応）。R2とManusは使わない。
- 上限は1ファイル1.99GB。95MBを超える場合は95MBずつのassetに分割し、再生時にWorkerがつなげる。1つのReleaseに置けるassetは1000個まで。
- 公開リポジトリのため、下書き・非公開エピソードの音声もReleaseから誰でも取得できる。
- Secrets: `PODCAST_ADMIN_PASSWORD`、`PODCAST_SESSION_SECRET`（32バイト以上）、`GITHUB_TOKEN`（このリポジトリのみ、Contents: Read and write のfine-grained token）。チャットやコミットに値を書かない。
- テスト: `npx tsx cloudflare/sair-worker/test/worker.test.ts`
- D1のスキーマ: `schema.sql`（未適用なら適用する）
- ログインは12時間有効。ログアウトとパスワード変更で失効する。
- reCAPTCHA v2（チェックボックス）: Secrets `RECAPTCHA_SITE_KEY` と `RECAPTCHA_SECRET_KEY` の両方を設定すると有効。サイトキーのドメインは `sqahia.github.io`。
- Internet Archive保存: Secrets `IA_ACCESS_KEY`、`IA_SECRET_KEY`。公開され、反映に時間がかかる。
