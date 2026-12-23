# S-AIR Cloudflare Worker migration foundation

This is an isolated migration target. It does not replace the current Express/MySQL backend and is not connected to the production GitHub Pages build.

## Architecture
- GitHub Pages remains the official frontend.
- Workers provides the API.
- D1 stores podcast metadata, broadcast state, and listener presence.
- R2 stores audio objects.

## Status
Implemented in this foundation: Worker routing, allowlisted CORS, signed password sessions, D1-backed show/episode CRUD, public catalog, broadcast state, listener presence, RSS generation, and R2 object reads.

Resumable audio upload is implemented with R2 multipart uploads. The CMS uploads sequential 16 MiB chunks, records the R2 upload ID and completed part ETags in D1, validates the final object in R2, and preserves the existing 20 GiB application limit. A single-request presigned PUT is deliberately rejected because Cloudflare Free Workers have a 100 MB inbound request-body limit. Abandoned multipart uploads are automatically cleaned up by R2 after its documented retention period.

A guarded one-time migration runner is provided at `scripts/migrate-podcast-to-cloudflare.ts`. It reads the source MySQL podcast tables, downloads and size-verifies each existing audio object through the current `/manus-storage/` proxy, uploads the media to the staging Worker in 16 MiB chunks, then imports shows and episodes into D1 while remapping media IDs. It resets the broadcast state to `off_air` and does not migrate ephemeral listener presence.

Run locally only after D1/R2 exist and the staging Worker is deployed:
1. Set `DATABASE_URL` to a read-only MySQL connection string, `SOURCE_API_BASE_URL` to the current Manus backend origin, `CLOUDFLARE_WORKER_URL` to the staging Worker URL, and `PODCAST_ADMIN_PASSWORD` to the staging admin password. Never commit these values or paste secrets into chat.
2. Run `pnpm migrate:cloudflare` first. This exports to ignored `migration-output/` and downloads media locally; it does not modify Cloudflare.
3. Review `migration-output/manifest.json` and verify every file.
4. Only on a fresh, empty staging D1 database, run `pnpm migrate:cloudflare -- --apply`. This creates the schema, uploads R2 media, then imports metadata. It is a one-time operation; do not run against production or repeat after a partial failure without reconciling existing objects and rows.

The runner does not delete or alter the source MySQL database or Manus storage. No production API URL, Pages deployment, or cutover changes are made.

## Setup
1. Create a new D1 database and R2 bucket.
2. Put the real D1 database ID in wrangler.toml; never commit credentials.
3. Apply schema.sql to the new D1 database using Wrangler.
4. Set PODCAST_ADMIN_PASSWORD and PODCAST_SESSION_SECRET using Wrangler secrets. Use a random session secret of at least 32 bytes.
5. Deploy only to a staging Worker URL. Do not change GitHub Pages VITE_API_BASE_URL yet.

The browser must send X-SQAHIA-Request: 1 on state-changing requests. Session cookies require HTTPS and credentialed cross-site requests. Audio chunks are 16 MiB; every non-final R2 part exceeds the 5 MiB minimum. The Cloudflare Free Worker ingress limit is 100 MB per request, so chunks remain well below it. Existing Manus media URLs must not be rewritten until every object has been copied and verified.
