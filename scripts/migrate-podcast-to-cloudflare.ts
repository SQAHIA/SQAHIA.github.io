import mysql from "mysql2/promise";
import { createWriteStream } from "node:fs";
import { mkdir, writeFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable, Transform } from "node:stream";
import { execFileSync } from "node:child_process";

type Row = Record<string, any>;
const OUT = resolve(process.env.SAIR_MIGRATION_DIR || "migration-output");
const CHUNK = 16 * 1024 * 1024;
const MAX = 20 * 1024 * 1024 * 1024;
const argApply = process.argv.includes("--apply");
const required = (name: string) => { const value = process.env[name]; if (!value) throw new Error(name + " is required"); return value; };
const sql = (v: unknown): string => v == null ? "NULL" : typeof v === "number" ? String(v) : "'" + String(v).replace(/'/g, "''").replace(/\0/g, "") + "'";
const date = (v: unknown) => v == null ? null : new Date(String(v).replace(" ", "T") + (String(v).includes("Z") ? "" : "Z")).toISOString();
const api = async (base: string, path: string, cookie: string, method = "POST", body?: unknown, headers: Record<string,string> = {}) => {
  const response = await fetch(new URL(path, base), { method, headers: { Cookie: cookie, "X-SQAHIA-Request": "1", ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(method + " " + path + " failed (" + response.status + "): " + JSON.stringify(payload));
  return payload as any;
};
async function downloadMedia(sourceBase: string, key: string, target: string, expectedSize: number) {
  const url = new URL("/manus-storage/" + key.split("/").map(encodeURIComponent).join("/"), sourceBase);
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok || !response.body) throw new Error("Source media download failed for " + key + " (" + response.status + ")");
  const length = Number(response.headers.get("content-length"));
  if (Number.isFinite(length) && length > 0 && length !== expectedSize) throw new Error("Source Content-Length mismatch for " + key);
  let received = 0;
  const counter = new Transform({ transform(chunk, _encoding, callback) { received += chunk.length; callback(null, chunk); } });
  await pipeline(Readable.fromWeb(response.body as import("node:stream/web").ReadableStream), counter, createWriteStream(target, { flags: "wx" }));
  if (received !== expectedSize) throw new Error("Downloaded size mismatch for " + key + ": expected " + expectedSize + ", got " + received);
}
async function uploadToWorker(base: string, cookie: string, media: Row, filePath: string) {
  const init = await api(base, "/api/podcast/media/resumable/init", cookie, "POST", { name: media.originalName, mimeType: media.mimeType, sizeBytes: Number(media.sizeBytes), storageKey: media.storageKey });
  const handle = await import("node:fs/promises").then(m => m.open(filePath, "r"));
  try {
    let offset = 0;
    while (offset < Number(media.sizeBytes)) {
      const size = Math.min(CHUNK, Number(media.sizeBytes) - offset);
      const buffer = Buffer.allocUnsafe(size);
      const { bytesRead } = await handle.read(buffer, 0, size, offset);
      if (bytesRead !== size) throw new Error("Local media read was short: " + media.storageKey);
      const response = await fetch(new URL("/api/podcast/media/resumable/" + encodeURIComponent(init.uploadId) + "/chunk", base), {
        method: "PUT", headers: { Cookie: cookie, "X-SQAHIA-Request": "1", "Upload-Offset": String(offset), "Content-Type": media.mimeType }, body: buffer,
      });
      const result = await response.json().catch(() => ({})) as any;
      if (!response.ok || Number(result.receivedBytes) !== offset + size) throw new Error("R2 chunk upload failed for " + media.storageKey + " at " + offset + ": " + JSON.stringify(result));
      offset += size;
      process.stdout.write("\\r" + media.originalName + ": " + Math.floor(offset / Number(media.sizeBytes) * 100) + "%");
    }
    process.stdout.write("\\n");
  } finally { await handle.close(); }
  const completed = await api(base, "/api/podcast/media/resumable/" + encodeURIComponent(init.uploadId) + "/complete", cookie);
  return await api(base, "/api/podcast/media", cookie, "POST", { ...completed, durationSeconds: media.durationSeconds ?? null });
}
async function main() {
  await mkdir(OUT, { recursive: true });
  const db = await mysql.createConnection({ uri: required("DATABASE_URL"), connectTimeout: 15000, dateStrings: true });
  try {
    const [shows] = await db.query<Row[]>("SELECT * FROM podcast_shows ORDER BY id");
    const [media] = await db.query<Row[]>("SELECT * FROM podcast_media ORDER BY id");
    const [episodes] = await db.query<Row[]>("SELECT * FROM podcast_episodes ORDER BY id");
    const [broadcastRows] = await db.query<Row[]>("SELECT * FROM podcast_broadcast WHERE id=1");
    const mediaById = new Map(media.map(m => [Number(m.id), m]));
    const showIds = new Set(shows.map(s => Number(s.id)));
    for (const e of episodes) if (!showIds.has(Number(e.showId)) || !mediaById.has(Number(e.mediaId))) throw new Error("Broken relation found in source episode id=" + e.id);
    for (const m of media) {
      const size = Number(m.sizeBytes);
      if (!Number.isSafeInteger(size) || size <= 0 || size > MAX) throw new Error("Invalid media size for media id=" + m.id);
      if (!new RegExp("^public/podcast/[a-f0-9-]+\\\\.(mp3|wav)$","i").test(String(m.storageKey))) throw new Error("Unexpected storage key for media id=" + m.id);
      if (!["audio/mpeg", "audio/wav", "audio/x-wav"].includes(String(m.mimeType).toLowerCase())) throw new Error("Unsupported media MIME type for media id=" + m.id);
    }
    const manifest = { exportedAt: new Date().toISOString(), counts: { shows: shows.length, media: media.length, episodes: episodes.length }, shows, media, episodes, broadcast: broadcastRows[0] || null };
    await writeFile(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
    const mediaDir = join(OUT, "media"); await mkdir(mediaDir, { recursive: true });
    for (const m of media) {
      const target = join(mediaDir, String(m.id) + (String(m.mimeType).toLowerCase() === "audio/mpeg" ? ".mp3" : ".wav"));
      if (!(await stat(target).catch(() => null))) await downloadMedia(required("SOURCE_API_BASE_URL"), String(m.storageKey), target, Number(m.sizeBytes));
      const info = await stat(target); if (info.size !== Number(m.sizeBytes)) throw new Error("Saved file size mismatch: " + m.storageKey);
    }
    console.log("Export complete:", manifest.counts, "files:", media.length, "output:", OUT);
    if (!argApply) { console.log("Dry run only. No Cloudflare resources were changed. Re-run with --apply to upload to the staging Worker and import D1."); return; }
    const worker = required("CLOUDFLARE_WORKER_URL").replace(/\\/$/, "");
    const password = required("PODCAST_ADMIN_PASSWORD");
    const config = "cloudflare/sair-worker/wrangler.toml";
    execFileSync("npx", ["wrangler@4", "d1", "execute", "sqahia-sair", "--remote", "--file", "cloudflare/sair-worker/schema.sql", "--config", config], { stdio: "inherit" });
    const login = await fetch(new URL("/api/auth/password-login", worker), { method: "POST", headers: { "Content-Type": "application/json", "X-SQAHIA-Request": "1" }, body: JSON.stringify({ password }) });
    if (!login.ok) throw new Error("Staging Worker login failed (" + login.status + ")");
    const setCookie = login.headers.get("set-cookie"); if (!setCookie) throw new Error("Staging Worker did not issue a session cookie");
    const cookie = setCookie.split(";")[0];
    const mediaMap = new Map<number, number>();
    for (const m of media) {
      const file = join(mediaDir, String(m.id) + (String(m.mimeType).toLowerCase() === "audio/mpeg" ? ".mp3" : ".wav"));
      const saved = await uploadToWorker(worker, cookie, m, file);
      if (!Number.isSafeInteger(Number(saved.id))) throw new Error("Worker did not return a media ID for source media " + m.id);
      mediaMap.set(Number(m.id), Number(saved.id));
    }
    const statements = ["PRAGMA foreign_keys=ON;", "BEGIN TRANSACTION;"];
    for (const s of shows) statements.push("INSERT INTO podcast_shows(id,slug,name,description,coverImageUrl,category,creator,status,createdAt,updatedAt) VALUES(" + [s.id,s.slug,s.name,s.description,s.coverImageUrl,s.category,s.creator,s.status,date(s.createdAt),date(s.updatedAt)].map(sql).join(",") + ");");
    for (const e of episodes) {
      const mapped = mediaMap.get(Number(e.mediaId)); if (!mapped) throw new Error("Missing migrated media mapping for episode " + e.id);
      statements.push("INSERT INTO podcast_episodes(id,showId,title,description,episodeNumber,category,thumbnailUrl,mediaId,publishAt,status,playCount,createdAt,updatedAt) VALUES(" + [e.id,e.showId,e.title,e.description,e.episodeNumber,e.category,e.thumbnailUrl,mapped,date(e.publishAt),e.status,e.playCount,date(e.createdAt),date(e.updatedAt)].map(sql).join(",") + ");");
    }
    statements.push("UPDATE podcast_broadcast SET episodeId=NULL,status='off_air',startedAt=NULL,updatedAt=datetime('now') WHERE id=1;");
    statements.push("COMMIT;");
    const sqlPath = join(OUT, "import-d1.sql"); await writeFile(sqlPath, statements.join("\n") + "\n", "utf8");

    execFileSync("npx", ["wrangler@4", "d1", "execute", "sqahia-sair", "--remote", "--file", sqlPath, "--config", config], { stdio: "inherit" });
    console.log("D1 import complete. Shows and episodes were imported; broadcast was intentionally reset to off_air.");
  } finally { await db.end(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
