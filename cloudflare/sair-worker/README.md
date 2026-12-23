# S-AIR Cloudflare Worker migration foundation

This is an isolated migration target. It does not replace the current Express/MySQL backend and is not connected to the production GitHub Pages build.

## Architecture
- GitHub Pages remains the official frontend.
- Workers provides the API.
- D1 stores podcast metadata, broadcast state, and listener presence.
- R2 stores audio objects.

## Status
Implemented in this foundation: Worker routing, allowlisted CORS, signed password sessions, D1-backed show/episode CRUD, public catalog, broadcast state, listener presence, RSS generation, and R2 object reads.

Deliberately not implemented: audio upload/presigning and resumable multipart upload. The existing server accepts files up to 20 GiB; a safe R2 multipart implementation and frontend protocol change are required before replacement. Upload endpoints must return 501 until then, never fake success.

Not implemented: importing existing MySQL rows or Manus-managed media. No production API URL, Pages deployment, or cutover changes are made.

## Setup
1. Create a new D1 database and R2 bucket.
2. Put the real D1 database ID in wrangler.toml; never commit credentials.
3. Apply schema.sql to the new D1 database using Wrangler.
4. Set PODCAST_ADMIN_PASSWORD and PODCAST_SESSION_SECRET using Wrangler secrets. Use a random session secret of at least 32 bytes.
5. Deploy only to a staging Worker URL. Do not change GitHub Pages VITE_API_BASE_URL yet.

The browser must send X-SQAHIA-Request: 1 on state-changing requests. Session cookies require HTTPS and credentialed cross-site requests. Existing Manus media URLs must not be rewritten until every object has been copied and verified.
