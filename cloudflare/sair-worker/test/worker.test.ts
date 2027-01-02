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
  async run() { const r = db.prepare(sql).run(...a); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }; },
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
// 分割アップロードと、境界をまたぐ再生
const PART = 95 * 1024 * 1024, total = PART + 10;
const assets = new Map<string, Uint8Array>();
const mocked = globalThis.fetch;
globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = String(input);
  if (url.startsWith("https://uploads.github.com/")) { const data = new Uint8Array(await new Response(init.body).arrayBuffer()); assets.set(new URL(url).searchParams.get("name")!, data); return new Response(JSON.stringify({ id: assets.size, size: data.length }), { status: 201 }); }
  const data = assets.get(url.split("/").pop()!);
  if (!data) return mocked(input, init);
  const range = init.headers?.Range;
  if (!range) return new Response(data);
  const [a, b] = range.slice(6).split("-").map(Number);
  return new Response(data.slice(a, b + 1), { status: 206 });
}) as typeof fetch;
assert.equal((await post("/api/podcast/media/multipart", { name: "b.mp3", mimeType: "audio/mpeg", size: 1_990_000_001 })).status, 413);
const big = await (await post("/api/podcast/media/multipart", { name: "b.mp3", mimeType: "audio/mpeg", size: total })).json() as any;
assert.equal(big.partCount, 2);
const putPart = (n: number, data: Uint8Array) => call(`/api/podcast/media/multipart/${big.uploadId}/${n}`, { method: "PUT", headers: { "Content-Type": "audio/mpeg", "Content-Length": String(data.length) }, body: data });
assert.equal((await post(`/api/podcast/media/multipart/${big.uploadId}/complete`, {})).status, 409);
assert.equal((await putPart(0, new Uint8Array(PART).fill(1))).status, 200);
assert.equal((await putPart(1, new Uint8Array(10).fill(2))).status, 200);
const bigMedia = await (await post(`/api/podcast/media/multipart/${big.uploadId}/complete`, {})).json() as any;
assert.equal(bigMedia.sizeBytes, total);
const across = await call(bigMedia.stableUrl, { headers: { Range: `bytes=${PART - 2}-${PART + 1}` } });
assert.equal(across.status, 206);
assert.deepEqual(new Uint8Array(await across.arrayBuffer()), new Uint8Array([1, 1, 2, 2]));
assert.equal((await (await call(bigMedia.stableUrl)).arrayBuffer()).byteLength, total);
assert.equal((await call(bigMedia.stableUrl, { method: "HEAD" })).headers.get("Content-Length"), String(total));

env.GITHUB_TOKEN = "";
assert.equal((await upload()).status, 503);
// 認証の強化
env.GITHUB_TOKEN = "dummy";
const login = (password: string, extra: object = {}) => post("/api/auth/password-login", { password, ...extra });
token = "";
token = (await (await login("test-password")).json() as any).token;
assert.equal((await call("/api/podcast/dashboard")).status, 200);
await post("/api/auth/logout", {});
assert.equal((await call("/api/podcast/dashboard")).status, 401, "ログアウトしたトークンは使えない");
token = (await (await login("test-password")).json() as any).token;
env.PODCAST_ADMIN_PASSWORD = "changed-password";
assert.equal((await call("/api/podcast/dashboard")).status, 401, "パスワード変更で失効する");
env.PODCAST_ADMIN_PASSWORD = "test-password";
token = "";
const burst = await Promise.all(Array.from({ length: 30 }, () => login("wrong")));
assert.equal(burst.filter(x => x.status === 401).length, 5, "同時送信でも5回まで");
assert.equal((await login("test-password")).status, 429);
db.exec("DELETE FROM podcast_login_attempts");
env.RECAPTCHA_SITE_KEY = "site"; env.RECAPTCHA_SECRET_KEY = "secret";
const previous = globalThis.fetch;
globalThis.fetch = (async (input: any, init: any) => String(input).includes("siteverify")
  ? new Response(JSON.stringify({ success: init.body.get("response") !== "bad", hostname: init.body.get("response") === "other" ? "evil.example" : "sqahia.github.io" }))
  : previous(input, init)) as typeof fetch;
assert.equal((await (await call("/api/auth/config")).json() as any).recaptchaSiteKey, "site");
for (const recaptchaToken of ["", "bad", "other"]) assert.equal((await login("test-password", { recaptchaToken })).status, 400);
assert.equal((await login("test-password", { recaptchaToken: "good" })).status, 200);
// Internet Archive（模擬）
db.exec("DELETE FROM podcast_login_attempts");
delete env.RECAPTCHA_SITE_KEY;
token = (await (await login("test-password")).json() as any).token;
const startIa = (size: number) => post("/api/podcast/media/multipart", { name: "番組.mp3", mimeType: "audio/mpeg", size, storage: "ia" });
assert.equal((await startIa(3)).status, 503);
env.IA_ACCESS_KEY = "a"; env.IA_SECRET_KEY = "s";
const log: string[] = [];
const beforeIa = globalThis.fetch;
globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = String(input);
  if (url.startsWith("https://s3.us.archive.org/")) {
    assert.equal(init.headers.Authorization, "LOW a:s");
    log.push(init.method + " " + (new URL(url).search || "(single)"));
    if (init.body instanceof ReadableStream) await new Response(init.body).arrayBuffer();
    if (url.endsWith("?uploads")) return new Response("<X><UploadId>u1</UploadId></X>");
    return new Response("", { headers: { ETag: '"e"' } });
  }
  if (url.startsWith("https://archive.org/download/")) return new Response("abc", { status: 200 });
  return beforeIa(input, init);
}) as typeof fetch;
for (const size of [3, PART + 3]) {
  const s = await (await startIa(size)).json() as any;
  for (let n = 0; n < s.partCount; n++) {
    const data = new Uint8Array(Math.min(PART, size - n * PART));
    assert.equal((await call(`/api/podcast/media/multipart/${s.uploadId}/${n}`, { method: "PUT", headers: { "Content-Type": "audio/mpeg", "Content-Length": String(data.length) }, body: data })).status, 200);
  }
  const m = await (await post(`/api/podcast/media/multipart/${s.uploadId}/complete`, {})).json() as any;
  assert.match(m.storageKey, /^ia\/sqahia-sair-/);
  assert.equal(await (await call(m.stableUrl)).text(), "abc");
}
assert.deepEqual(log, ["PUT (single)", "POST ?uploads", "PUT ?partNumber=1&uploadId=u1", "PUT ?partNumber=2&uploadId=u1", "POST ?uploadId=u1"]);
// 追加機能
assert.equal((await (await call("/api/podcast/settings")).json() as any).endBehavior, "tone");
const saved = await (await post("/api/podcast/settings", { timeSignal: true, signalMinutes: 30, silenceSeconds: 1 }, "PUT")).json() as any;
assert.deepEqual([saved.timeSignal, saved.signalMinutes, saved.silenceSeconds], [true, 30, 2]);
const list = await (await call("/api/podcast/media")).json() as any[];
const usedItem = list.find(x => x.uses > 0), freeItem = list.find(x => x.uses === 0 && x.storageKey.startsWith("ia/"));
assert.equal((await post(`/api/podcast/media/${usedItem.id}/info`, { durationSeconds: 12.4, lufs: -20, peak: 0.5 }, "PUT")).status, 200);
const onAir = await (await post("/api/podcast/broadcast/start", { episodeId: ep.id })).json() as any;
assert.equal(onAir.settings.timeSignal, true); assert.equal(onAir.loudness.lufs, -20);
assert.equal((await post(`/api/podcast/media/${usedItem.id}`, {}, "DELETE")).status, 409);
const beforeDelete = globalThis.fetch;
globalThis.fetch = (async (input: any, init: any = {}) => init.method === "DELETE" && String(input).startsWith("https://s3.us.archive.org/") ? new Response(null, { status: 204 }) : beforeDelete(input, init)) as typeof fetch;
assert.equal((await post(`/api/podcast/media/${freeItem.id}`, {}, "DELETE")).status, 200);
assert.equal((await post(`/api/podcast/shows/${show.id}/permanent`, {}, "DELETE")).status, 200);
assert.equal((await (await call("/api/podcast/broadcast")).json() as any).status, "off_air");
const savedToken = token; token = "";
for (const path of ["/api/podcast/settings", "/api/podcast/media"]) assert.equal((await call(path)).status, 401);
token = savedToken;
// 50人制限
db.exec("DELETE FROM podcast_presence");
const beat = async (n: number) => (await (await post("/api/podcast/presence", { clientId: "listener-" + String(n).padStart(6, "0") })).json() as any);
const results = await Promise.all(Array.from({ length: 60 }, (_, i) => beat(i)));
assert.equal(results.filter(x => !x.full).length, 50);
assert.equal((await beat(results.findIndex(x => !x.full))).full, false, "参加中の人は続けられる");
assert.equal((await beat(999)).full, true);
db.exec("UPDATE podcast_presence SET lastSeenAt=datetime('now','-151 seconds')");
assert.equal((await beat(999)).full, false, "空きができれば参加できる");
// お便りとコメント
db.exec("DELETE FROM podcast_login_attempts; INSERT INTO podcast_shows(id,slug,name,description,creator,category) VALUES(900,'l','l','','c','c'); INSERT INTO podcast_media(id,storageKey,stableUrl,originalName,mimeType,sizeBytes) VALUES(900,'k','u','o','audio/mpeg',1); INSERT INTO podcast_episodes(id,showId,title,description,mediaId,status) VALUES(900,900,'c','',900,'published')");
const adminToken = token; token = "";
const send = (extra: object) => post("/api/podcast/listener", { name: "n", body: "b", ...extra });
assert.equal((await send({})).status, 201);
assert.equal((await send({ kind: "comment", episodeId: 900 })).status, 201);
assert.equal((await send({ name: "" })).status, 400);
assert.equal((await send({})).status, 201);
assert.equal((await send({})).status, 429);
assert.equal((await call("/api/podcast/messages")).status, 401);
assert.equal((await (await call("/api/podcast/listener?episodeId=900")).json() as any[]).length, 0, "承認前は非公開");
token = adminToken;
const inbox = await (await call("/api/podcast/messages")).json() as any[];
assert.equal(inbox.length, 3);
await post("/api/podcast/messages/" + inbox.find(m => m.kind === "comment").id, { status: "adopted", reply: "ok" }, "PATCH");
token = "";
assert.equal((await (await call("/api/podcast/listener?episodeId=900")).json() as any[])[0].reply, "ok");
token = adminToken;
// アンケート、履歴、番組表の復元
assert.equal((await post("/api/podcast/polls", { episodeId: 900, question: "q", options: ["a", "b"], showResults: true })).status, 201);
token = "";
const pollData = await (await call("/api/podcast/poll?episodeId=900")).json() as any;
assert.equal((await post("/api/podcast/poll", { pollId: pollData.id, choice: 1 })).status, 201);
assert.equal((await post("/api/podcast/poll", { pollId: pollData.id, choice: 0 })).status, 409);
assert.equal((await post("/api/podcast/poll", { pollId: pollData.id, choice: 5 })).status, 400);
assert.deepEqual((await (await call("/api/podcast/poll?episodeId=900")).json() as any).results, [0, 1]);
assert.equal((await call("/api/podcast/history")).status, 401);
token = adminToken;
await post("/api/podcast/epg", { content: "# S-AIR EPG v1\n2027-01-01|10:00|11:00|X|d|g" }, "PUT");
const entries = await (await call("/api/podcast/history")).json() as any[];
assert.match(entries.find(x => x.action === "PUT /api/podcast/epg").beforeText, /2026-12-25/);
// 権利管理とスポンサー
const publish = () => post("/api/podcast/episodes", { showId: 900, mediaId: 900, title: "r", description: "", status: "published" });
assert.equal((await post("/api/podcast/rights", { enforce: true }, "PUT")).status, 200);
assert.equal((await publish()).status, 409);
assert.equal((await post("/api/podcast/broadcast/start", { episodeId: 900 })).status, 409);
await post("/api/podcast/rights/900", { broadcast: 1, podcast: 1 }, "PUT");
assert.equal((await publish()).status, 201);
assert.equal((await post("/api/podcast/broadcast/start", { episodeId: 900 })).status, 200);
await post("/api/podcast/rights/900", { broadcast: 1, podcast: 1, expiresOn: "2000-01-01" }, "PUT");
assert.equal((await publish()).status, 409);
await post("/api/podcast/sponsors", { name: "S", siteUrl: "javascript:alert(1)" });
token = "";
const shown = await (await call("/api/podcast/sponsors/public")).json() as any[];
assert.equal(shown[0].siteUrl, null);
assert.equal((await call("/api/podcast/sponsors")).status, 401);
token = adminToken;
// Discord（署名は本物のEd25519、Discord側は模擬）
const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]) as CryptoKeyPair;
const hex = (b: ArrayBuffer) => Buffer.from(b).toString("hex");
env.DISCORD_PUBLIC_KEY = hex(await crypto.subtle.exportKey("raw", pair.publicKey));
const interact = async (payload: unknown, tamper = false) => {
  const body = JSON.stringify(payload), ts = "1";
  const sig = hex(await crypto.subtle.sign({ name: "Ed25519" }, pair.privateKey, new TextEncoder().encode(ts + body)));
  return worker.fetch(new Request("https://api.test/api/discord/interactions", { method: "POST", headers: { "Content-Type": "application/json", "X-Signature-Ed25519": sig, "X-Signature-Timestamp": ts }, body: tamper ? body + " " : body }), env);
};
assert.equal((await interact({ type: 1 }, true)).status, 401);
assert.equal((await (await interact({ type: 1 })).json() as any).type, 1);
const reply = async (name: string, options: unknown[] = []) => (await (await interact({ type: 2, data: { name, options } })).json() as any);
assert.match((await reply("schedule", [{ name: "date", value: "2027-01-01" }])).data.content, /10:00〜11:00 X/);
assert.equal((await reply("message")).type, 9);
const sent: string[] = [];
const beforeDiscord = globalThis.fetch;
globalThis.fetch = (async (input: any, init: any = {}) => { if (String(input).startsWith("https://discord.com/")) { sent.push(String(init.body)); return new Response("{}"); } return beforeDiscord(input, init); }) as typeof fetch;
env.DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/1/x";
await post("/api/podcast/rights", { enforce: false }, "PUT");
assert.equal((await post("/api/podcast/broadcast/start", { episodeId: 900 })).status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0], /NOW ON AIR/);
assert.match((await reply("onair")).data.content, /NOW ON AIR/);
const modal = { type: 5, member: { user: { id: "7" } }, data: { custom_id: "letter", components: [{ components: [{ custom_id: "name", value: "d" }] }, { components: [{ custom_id: "body", value: "from discord" }] }] } };
assert.equal((await (await interact(modal)).json() as any).data.flags, 64);
assert.ok((await (await call("/api/podcast/messages")).json() as any[]).some(m => m.body === "from discord"));
// 編集できるページ
assert.equal((await post("/api/podcast/pages/terms", { title: "t", body: "b" }, "PUT")).status, 200);
assert.equal((await post("/api/podcast/pages/support", { title: "c", body: "", url: "javascript:alert(1)" }, "PUT")).status, 400);
token = "";
assert.equal((await (await call("/api/podcast/pages")).json() as any[])[0].title, "t");
assert.equal((await post("/api/podcast/pages/terms", { title: "x", body: "" }, "PUT")).status, 401);
token = adminToken;
console.log("Worker tests: OK");
