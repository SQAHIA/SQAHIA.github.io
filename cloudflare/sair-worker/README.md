# S-AIR Podcast API (Cloudflare Worker + D1 + GitHub Releases)

- 音声はリポジトリのRelease `sair-audio` に保存し、Workerが中継して配信する（Range・CORS対応）。R2とManusは使わない。
- 上限は1ファイル95MB（Workerのリクエスト本文の上限に合わせた値）。
- 公開リポジトリのため、下書き・非公開エピソードの音声もReleaseから誰でも取得できる。
- Secrets: `PODCAST_ADMIN_PASSWORD`、`PODCAST_SESSION_SECRET`（32バイト以上）、`GITHUB_TOKEN`（このリポジトリのみ、Contents: Read and write のfine-grained token）。チャットやコミットに値を書かない。
- テスト: `npx tsx cloudflare/sair-worker/test/worker.test.ts`
- D1のスキーマ: `schema.sql`（未適用なら適用する）
