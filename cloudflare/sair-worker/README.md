# S-AIR Cloudflare Worker migration foundation

This is an isolated migration target. It does not replace the current Express/MySQL backend and is not connected to the production GitHub Pages build.

## Architecture
- GitHub Pages remains the official frontend.
- Cloudflare Workers provides the API.
- D1 stores podcast metadata, broadcast state, and listener presence.
- Existing Manus Managed Storage remains the audio store. R2 is not required for this migration stage.

## Current implementation
The Worker includes password-session authentication, CORS restrictions, D1-backed show/episode CRUD, public catalog, broadcast state, listener presence, RSS generation, and a media proxy compatible with the existing Express storage proxy.

The legacy media proxy uses the same contract as `server/http.ts`: it requests `v1/storage/presign/get?path=...` with a Bearer token, then redirects to the returned signed URL. Configure `MANUS_API_URL` and `MANUS_API_KEY` as Worker secrets only after deployment. Never commit or paste secrets into chat.

Audio upload is deliberately unavailable on this Worker while R2 is not configured. Continue uploading audio through the existing CMS/backend until an alternative upload target is implemented. Existing media objects remain in Manus storage and are not copied or deleted.

## Metadata migration
The migration runner reads the existing MySQL podcast tables and exports a reviewable manifest and SQL file. It preserves show, media, and episode IDs and storage keys; it does not download, upload, or delete audio. Broadcast state is reset to `off_air`; ephemeral listener presence is not migrated.

1. Set `DATABASE_URL` locally to a read-only connection string for the current MySQL database. Do not commit it or paste it into chat.
2. Run `pnpm migrate:cloudflare` to export `migration-output/manifest.json` and `migration-output/import-d1.sql`. This does not change Cloudflare.
3. Review the exported manifest and SQL.
4. Only against the newly created, empty staging D1 database, run `pnpm migrate:cloudflare -- --apply`. This applies the schema and imports metadata once. Do not repeat after a partial failure without reconciling the D1 contents.

The runner does not change the source MySQL database, Manus storage, production API URL, or GitHub Pages deployment.

## Staging setup
1. The D1 database ID in `wrangler.toml` must match the staging database created in Cloudflare.
2. Set `PODCAST_ADMIN_PASSWORD` and a random `PODCAST_SESSION_SECRET` of at least 32 bytes as Worker secrets.
3. Set `MANUS_API_URL` and `MANUS_API_KEY` as Worker secrets to enable legacy audio playback through the Worker.
4. Deploy only the staging Worker. Do not change GitHub Pages `VITE_API_BASE_URL` yet.
5. Verify health, CMS login, public catalog, audio playback, broadcast start/stop, and RSS before considering any production cutover.

The browser must send `X-SQAHIA-Request: 1` on state-changing requests. Session cookies require HTTPS and credentialed cross-origin requests.
