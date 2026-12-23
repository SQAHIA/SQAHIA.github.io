# S-AIR Cloudflare Worker migration foundation

This is an isolated migration target. It does not replace the current Express/MySQL backend and is not connected to the production GitHub Pages build.

## Architecture
- GitHub Pages remains the official frontend.
- Workers provides the API.
- D1 stores podcast metadata, broadcast state, and listener presence.
- Existing Manus Managed Storage remains the audio store for the first staging phase. R2 is optional and is not bound until billing-free access is available.

## Status
Implemented in this foundation: Worker routing, allowlisted CORS, signed password sessions, D1-backed show/episode CRUD, public catalog, broadcast state, listener presence, RSS generation, and R2 object reads.

R2 multipart upload support is present in the Worker code, but upload initialization returns HTTP 503 while the AUDIO binding is absent. Existing audio playback can be proxied through Manus Managed Storage when MANUS_API_URL and MANUS_API_KEY are configured as Worker secrets. This allows the API/database migration to be staged without requiring R2 billing setup. Do not claim audio upload has migrated: new uploads remain on the existing Manus backend until a compatible upload route is explicitly implemented and tested.

Data migration must be split into phases. First migrate podcast metadata from MySQL to D1 and validate it. Keep media in Manus Managed Storage; do not run any R2 media migration while the R2 binding is unavailable. Broadcast state should be reset to `off_air`; ephemeral listener presence should not be migrated.

Run locally only after D1/R2 exist and the staging Worker is deployed:
1. Set `DATABASE_URL` to a read-only MySQL connection string, `SOURCE_API_BASE_URL` to the current Manus backend origin, `CLOUDFLARE_WORKER_URL` to the staging Worker URL, and `PODCAST_ADMIN_PASSWORD` to the staging admin password. Never commit these values or paste secrets into chat.
2. Run `pnpm migrate:cloudflare` first. This exports to ignored `migration-output/` and downloads media locally; it does not modify Cloudflare.
3. Review `migration-output/manifest.json` and verify every file.
4. Only on a fresh, empty staging D1 database, run `pnpm migrate:cloudflare -- --apply`. This creates the schema, uploads R2 media, then imports metadata. It is a one-time operation; do not run against production or repeat after a partial failure without reconciling existing objects and rows.

The runner does not delete or alter the source MySQL database or Manus storage. No production API URL, Pages deployment, or cutover changes are made.

## Setup
1. Create the D1 database and put its real ID in wrangler.toml.
2. R2 is optional for this phase; no R2 binding is required.
3. Apply schema.sql to the new D1 database using Wrangler.
4. Set PODCAST_ADMIN_PASSWORD and PODCAST_SESSION_SECRET using Wrangler secrets. Use a random session secret of at least 32 bytes.
5. If continuing legacy Manus audio playback through this Worker, set MANUS_API_URL and MANUS_API_KEY as Worker secrets directly in the Cloudflare dashboard. Never commit or paste them into chat.
6. Deploy only to a staging Worker URL. Do not change GitHub Pages VITE_API_BASE_URL yet.

The browser must send X-SQAHIA-Request: 1 on state-changing requests. Session cookies require HTTPS and credentialed cross-site requests. The public media route reads from R2 when configured; otherwise it requests a short-lived read URL from Manus Managed Storage and redirects to it. Do not rewrite existing Manus media URLs until playback has been tested end-to-end.
