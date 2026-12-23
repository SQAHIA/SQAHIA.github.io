// 実行: npx tsx cloudflare/sair-worker/test/worker.test.ts （Node 22.13以上、GitHubは模擬）
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index";

(globalThis as any).FixedLengthStream = class extends TransformStream { constructor(_n: number) { super(); } };
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
const DB = { prepare(sql: string) { let a: any[] = []; const s = {
  bind(...v: any[]) { a = v; return s; },
  async first() { return db.prepare(sql).get(...a) ?? null; },
  async all() { return { results: db.prepare(sql).all(...a) }; },
  async run() { const r = db.prepare(sql).run(...a); return { meta: { last_row_id: Number(r.lastInsertRowid) } }; },
}; return s; } };
const env: any = { DB, PODCAST_ADMIN_PASSWORD: "test-password", PODCAST_SESSION_SECRET: "x".repeat(40), GITHUB_TOKEN: "dummy", GITHUB_REPO: "o/r" };

let stored = new Uint8Array(), releaseExists = false;
globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = String(input), json = (v: unknown, s = 200) => new Response(JSON.stringify(v), { status: s });
  if (url.endsWith("/releases/tags/sair-audio")) return releaseExists ? json({ id: 1 }) : json({}, 404);
  if (url.endsWith("/releases") && init.method === "POST") { releaseExists = true; return json({ id: 1 }, 201); }
  if (url.startsWith("https://uploads.github.com/")) { stored = new Uint8Array(await new Response(init.body).arrayBuffer()); return json({ id: 9, size: stored.length }, 201); }
  if (url.startsWith("https://github.com/o/r/releases/download/sair-audio/")) {
    const range = init.headers?.Range;
    if (!range) return new Response(stored, { headers: { "Content-Type": "application/octet-stream", "Content-Length": String(stored.length) } });
    const [a, b] = range.slice(6).split("-").map(Number);
    return new Response(stored.slice(a, b + 1), { status: 206, headers: { "Content-Range": `bytes ${a}-${b}/${stored.length}` } });
  }
  throw new Error("unexpected fetch " + url);
}) as typeof fetch;

const origin = "https://sqahia.github.io";
let token = "";
const call = (path: string, init: any = {}) => worker.fetch(new Request("https://api.test" + path, { ...init, headers: { Origin: origin, "X-SQAHIA-Request": "1", ...(token ? { Authorization: "Bearer " + token } : {}), ...init.headers } }), env);
const post = (path: string, body: unknown, method = "POST") => call(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const audio = new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4, 5, 6]);
const upload = () => call("/api/podcast/media/upload?name=a.wav", { method: "PUT", headers: { "Content-Type": "audio/wav", "Content-Length": String(audio.length) }, body: audio });

const pre = await call("/api/auth/password-login", { method: "OPTIONS" });
assert.equal(pre.status, 204);
assert.match(pre.headers.get("Access-Control-Allow-Headers")!, /X-SQAHIA-Request.*Authorization/);
assert.equal((await upload()).status, 401);
assert.equal((await post("/api/auth/password-login", { password: "wrong" })).status, 401);
token = (await (await post("/api/auth/password-login", { password: "test-password" })).json() as any).token;
assert.equal((await (await call("/api/auth/me")).json() as any).admin, true);

const up = await upload(); assert.equal(up.status, 201);
const media = await up.json() as any;
assert.deepEqual(stored, audio);
assert.match(media.stableUrl, /^\/api\/podcast\/media\/file\/github\/sair-audio\/.+\.wav$/);
const show = await (await post("/api/podcast/shows", { name: "Test", description: "d", status: "published" })).json() as any;
const ep = await (await post("/api/podcast/episodes", { showId: show.id, mediaId: media.id, title: "t", status: "published" })).json() as any;
const pub = await (await call("/api/podcast/public")).json() as any;
assert.equal(pub.episodes[0].media.stableUrl, media.stableUrl);
assert.equal((await (await post("/api/podcast/broadcast/start", { episodeId: ep.id })).json() as any).status, "on_air");

token = "";
const full = await call(media.stableUrl);
assert.equal(full.headers.get("Content-Type"), "audio/wav");
assert.equal(full.headers.get("Access-Control-Allow-Origin"), origin);
assert.deepEqual(new Uint8Array(await full.arrayBuffer()), audio);
const part = await call(media.stableUrl, { headers: { Range: "bytes=2-4" } });
assert.equal(part.status, 206);
assert.deepEqual(new Uint8Array(await part.arrayBuffer()), audio.slice(2, 5));
assert.equal((await call(media.stableUrl, { method: "HEAD" })).status, 200);
assert.match(await (await call("/api/podcast/rss/" + show.slug)).text(), /enclosure url="https:\/\/api\.test\/api\/podcast\/media\/file\/github\//);

token = (await (await post("/api/auth/password-login", { password: "test-password" })).json() as any).token;
assert.equal((await post("/api/podcast/epg", { content: "# S-AIR EPG v1\n2026-12-25|10:00|11:00|A|B|C" }, "PUT")).status, 200);
assert.equal((await post("/api/podcast/epg", { content: "bad" }, "PUT")).status, 400);
env.GITHUB_TOKEN = "";
assert.equal((await upload()).status, 503);
console.log("Worker tests: OK");
