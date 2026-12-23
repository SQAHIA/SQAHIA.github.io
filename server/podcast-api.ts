import type { Express, Request, Response } from "express";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createMedia, createEpisode, createShow, getBroadcast, getDashboard, getEpisodeById, getMediaById, getShowById, getShowBySlug, incrementPlayCount, listEpisodes, listShows, archiveEpisode, archiveShow, getEpgText, saveEpgText, startBroadcast, stopBroadcast, touchPodcastPresence, updateEpisode, updateShow, type EpisodeStatus, type ShowStatus } from "./podcast-db";
import { requireAdmin } from "./podcast-auth";

const MAX_AUDIO_BYTES = 20 * 1_073_741_824;
const AUDIO_TYPES = { "audio/mpeg": ".mp3", "audio/wav": ".wav", "audio/x-wav": ".wav" } as const;
const RESUMABLE_CHUNK_BYTES = 16 * 1024 * 1024;
const RESUMABLE_DIR = path.join(process.env.TMPDIR || "/tmp", "sqahia-podcast-uploads");
type ResumableUpload = { id: string; filePath: string; storageKey: string; stableUrl: string; uploadUrl: string; originalName: string; mimeType: string; sizeBytes: number; receivedBytes: number };
async function saveResumable(upload: ResumableUpload) { await mkdir(RESUMABLE_DIR, { recursive: true }); await writeFile(path.join(RESUMABLE_DIR, `${upload.id}.json`), JSON.stringify(upload), "utf8"); }
async function loadResumable(id: string) { try { return JSON.parse(await readFile(path.join(RESUMABLE_DIR, `${id}.json`), "utf8")) as ResumableUpload; } catch { return null; } }
async function removeResumable(upload: ResumableUpload) { await Promise.all([rm(upload.filePath, { force: true }), rm(path.join(RESUMABLE_DIR, `${upload.id}.json`), { force: true })]); }

function bodyString(value: unknown, fallback = "") { return typeof value === "string" ? value.trim() : fallback; }
function bodyNumber(value: unknown) { const n = Number(value); return Number.isFinite(n) ? n : null; }
function bodyNullableString(value: unknown) { const result = bodyString(value); return result || null; }
function validShowStatus(value: unknown): value is ShowStatus { return value === "draft" || value === "published" || value === "archived"; }
function validEpisodeStatus(value: unknown): value is EpisodeStatus { return value === "draft" || value === "private" || value === "published" || value === "archived"; }
function sendError(res: Response, error: unknown) { console.error(error); return res.status(500).json({ error: "サーバー処理に失敗しました" }); }
function escapeXml(value: unknown) { return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;"); }
function publicOrigin(req: Request) { const forwarded = String(req.headers["x-forwarded-proto"] || "").split(",")[0]; const host = String(req.headers["x-forwarded-host"] || req.headers.host || ""); return `${forwarded || "https"}://${host}`; }
function isoDate(value: string | null) { return new Date(value || Date.now()).toUTCString(); }

async function storagePresign(storageKey: string) {
  const base = process.env.MANUS_API_URL;
  const apiKey = process.env.MANUS_API_KEY;
  if (!base || !apiKey) throw new Error("Managed Storage configuration is missing");
  const url = new URL("v1/storage/presign/put", `${base.replace(/\/$/, "")}/`);
  url.searchParams.set("path", storageKey);
  const response = await fetch(url, { headers: { Authorization: `Bearer ${apiKey}` } });
  if (!response.ok) throw new Error(`Storage presign failed (${response.status})`);
  const result = await response.json() as { uploadUrl?: string; url?: string };
  const uploadUrl = result.uploadUrl || result.url;
  if (!uploadUrl) throw new Error("Storage presign did not return an upload URL");
  return uploadUrl;
}

export function registerPodcastApi(app: Express) {
  app.get("/api/podcast/health", (_req, res) => res.json({ ok: true, databaseConfigured: Boolean(process.env.DATABASE_URL), storageConfigured: Boolean(process.env.MANUS_API_URL && process.env.MANUS_API_KEY) }));
  app.get("/api/podcast/epg.txt", async (_req, res) => {
    try {
      res.type("text/plain; charset=utf-8").set("Cache-Control", "no-store").send(await getEpgText());
    } catch (e) { sendError(res, e); }
  });
  app.get("/api/podcast/epg", requireAdmin, async (_req, res) => {
    try { res.json({ content: await getEpgText() }); } catch (e) { sendError(res, e); }
  });
  app.put("/api/podcast/epg", requireAdmin, async (req, res) => {
    try {
      const content = typeof req.body?.content === "string" ? req.body.content.replace(/^\\uFEFF/, "") : null;
      if (content === null) return res.status(400).json({ error: "TXT本文が必要です" });
      if (Buffer.byteLength(content, "utf8") > 1_000_000) return res.status(413).json({ error: "TXTは1MB以下にしてください" });
      const errors: string[] = [];
      for (const [index, raw] of content.split(/\\r?\\n/).entries()) {
        const line = raw.trim();
        if (!line || line.startsWith("#")) continue;
        const fields = line.split("|");
        if (fields.length !== 6) { errors.push(`${index + 1}行目: 6項目を | で区切ってください`); continue; }
        const [date, start, end, title] = fields.map(value => value.trim());
        if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) errors.push(`${index + 1}行目: 日付はYYYY-MM-DDで指定してください`);
        if (!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(start) || !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(end)) errors.push(`${index + 1}行目: 時刻は00:00〜23:59で指定してください`);
        if (!title) errors.push(`${index + 1}行目: 番組名が必要です`);
      }
      if (errors.length) return res.status(400).json({ error: "TXTの形式を確認してください", details: errors.slice(0, 20) });
      res.json({ content: await saveEpgText(content), saved: true });
    } catch (e) { sendError(res, e); }
  });


  app.get("/api/podcast/dashboard", requireAdmin, async (_req, res) => { try { res.json(await getDashboard()); } catch (e) { sendError(res, e); } });
  app.get("/api/podcast/shows", requireAdmin, async (_req, res) => { try { res.json(await listShows()); } catch (e) { sendError(res, e); } });
  app.post("/api/podcast/shows", requireAdmin, async (req, res) => {
    try {
      const name = bodyString(req.body?.name); if (!name) return res.status(400).json({ error: "番組名は必須です" });
      const show = await createShow({ name, description: bodyString(req.body?.description), coverImageUrl: bodyNullableString(req.body?.coverImageUrl), category: bodyString(req.body?.category, "Special"), creator: bodyString(req.body?.creator, "SQAHIA Digital"), status: validShowStatus(req.body?.status) ? req.body.status : "draft" });
      res.status(201).json(show);
    } catch (e) { sendError(res, e); }
  });
  app.patch("/api/podcast/shows/:id", requireAdmin, async (req, res) => { try { const show = await updateShow(Number(req.params.id), req.body || {}); if (!show) return res.status(404).json({ error: "番組が見つかりません" }); res.json(show); } catch (e) { sendError(res, e); } });
  app.delete("/api/podcast/shows/:id", requireAdmin, async (req, res) => { try { const ok = await archiveShow(Number(req.params.id)); if (!ok) return res.status(404).json({ error: "番組が見つかりません" }); res.json({ ok: true, archived: true }); } catch (e) { sendError(res, e); } });

  app.get("/api/podcast/episodes", requireAdmin, async (_req, res) => { try { res.json(await listEpisodes()); } catch (e) { sendError(res, e); } });
  app.post("/api/podcast/episodes", requireAdmin, async (req, res) => {
    try {
      const title = bodyString(req.body?.title); const showId = bodyNumber(req.body?.showId); const mediaId = bodyNumber(req.body?.mediaId);
      if (!title || !showId || !mediaId) return res.status(400).json({ error: "タイトル、番組、音声ファイルは必須です" });
      if (!await getShowById(showId)) return res.status(400).json({ error: "番組が見つかりません" });
      if (!await getMediaById(mediaId)) return res.status(400).json({ error: "音声ファイルが見つかりません" });
      const episode = await createEpisode({ showId, mediaId, title, description: bodyString(req.body?.description), episodeNumber: bodyNumber(req.body?.episodeNumber), category: bodyString(req.body?.category, "Special"), thumbnailUrl: bodyNullableString(req.body?.thumbnailUrl), publishAt: bodyNullableString(req.body?.publishAt), status: validEpisodeStatus(req.body?.status) ? req.body.status : "draft" });
      res.status(201).json(episode);
    } catch (e) { sendError(res, e); }
  });
  app.patch("/api/podcast/episodes/:id", requireAdmin, async (req, res) => { try { const episode = await updateEpisode(Number(req.params.id), req.body || {}); if (!episode) return res.status(404).json({ error: "エピソードが見つかりません" }); res.json(episode); } catch (e) { sendError(res, e); } });
  app.delete("/api/podcast/episodes/:id", requireAdmin, async (req, res) => { try { const ok = await archiveEpisode(Number(req.params.id)); if (!ok) return res.status(404).json({ error: "エピソードが見つかりません" }); res.json({ ok: true, archived: true }); } catch (e) { sendError(res, e); } });

  app.post("/api/podcast/media/presign", requireAdmin, async (req, res) => {
    try {
      const name = bodyString(req.body?.name); const mimeType = bodyString(req.body?.mimeType).toLowerCase(); const sizeBytes = bodyNumber(req.body?.sizeBytes);
      if (!name || !mimeType || !sizeBytes) return res.status(400).json({ error: "ファイル情報が不足しています" });
      const extension = AUDIO_TYPES[mimeType as keyof typeof AUDIO_TYPES];
      if (!extension || !new RegExp(`\\${extension}$`, "i").test(name)) return res.status(415).json({ error: "MP3またはWAV（audio/mpeg / audio/wav）のみアップロードできます" });
      if (sizeBytes <= 0 || sizeBytes > MAX_AUDIO_BYTES) return res.status(413).json({ error: "ファイルサイズは20GB以下にしてください" });
      const safeName = name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-150);
      const storageKey = `public/podcast/${cryptoRandomUuid()}${extension}`;
      const uploadUrl = await storagePresign(storageKey);
      res.json({ uploadUrl, storageKey, stableUrl: `/manus-storage/${storageKey}`, originalName: safeName, mimeType, sizeBytes });
    } catch (e) { sendError(res, e); }
  });
  app.post("/api/podcast/media/resumable/init", requireAdmin, async (req, res) => {
    try {
      const name = bodyString(req.body?.name); const mimeType = bodyString(req.body?.mimeType).toLowerCase(); const sizeBytes = bodyNumber(req.body?.sizeBytes); const extension = AUDIO_TYPES[mimeType as keyof typeof AUDIO_TYPES];
      if (!name || !mimeType || !sizeBytes) return res.status(400).json({ error: "ファイル情報が不足しています" });
      if (!extension || !new RegExp(`\\${extension}$`, "i").test(name)) return res.status(415).json({ error: "MP3またはWAVのみアップロードできます" });
      if (sizeBytes <= 0 || sizeBytes > MAX_AUDIO_BYTES) return res.status(413).json({ error: "ファイルサイズは20GB以下にしてください" });
      const id = cryptoRandomUuid(); const storageKey = `public/podcast/${cryptoRandomUuid()}${extension}`; const uploadUrl = await storagePresign(storageKey); const upload: ResumableUpload = { id, filePath: path.join(RESUMABLE_DIR, `${id}.part`), storageKey, stableUrl: `/manus-storage/${storageKey}`, uploadUrl, originalName: name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-150), mimeType, sizeBytes, receivedBytes: 0 };
      await saveResumable(upload); await writeFile(upload.filePath, ""); res.json({ uploadId: id, chunkSize: RESUMABLE_CHUNK_BYTES, receivedBytes: 0, originalName: upload.originalName, mimeType, sizeBytes, storageKey, stableUrl: upload.stableUrl });
    } catch (e) { sendError(res, e); }
  });
  app.put("/api/podcast/media/resumable/:id/chunk", requireAdmin, async (req, res) => {
    try {
      const upload = await loadResumable(req.params.id); if (!upload) return res.status(404).json({ error: "アップロードセッションが見つかりません" });
      const offset = Number(req.headers["upload-offset"]); const length = Number(req.headers["content-length"]); if (!Number.isSafeInteger(offset) || offset !== upload.receivedBytes || !Number.isSafeInteger(length) || length <= 0 || length > RESUMABLE_CHUNK_BYTES || offset + length > upload.sizeBytes) return res.status(400).json({ error: "チャンク位置またはサイズが不正です", receivedBytes: upload.receivedBytes });
      await new Promise<void>((resolve, reject) => { let received = 0; const target = createWriteStream(upload.filePath, { flags: "r+", start: offset }); req.on("data", chunk => { received += chunk.length; }); req.pipe(target); target.on("finish", () => received === length ? resolve() : reject(new Error("チャンクの実サイズがContent-Lengthと一致しません"))); target.on("error", reject); req.on("error", reject); });
      upload.receivedBytes += length; await saveResumable(upload); res.json({ uploadId: upload.id, receivedBytes: upload.receivedBytes, complete: upload.receivedBytes === upload.sizeBytes });
    } catch (e) { sendError(res, e); }
  });
  app.post("/api/podcast/media/resumable/:id/complete", requireAdmin, async (req, res) => {
    try {
      const upload = await loadResumable(req.params.id); if (!upload) return res.status(404).json({ error: "アップロードセッションが見つかりません" }); if (upload.receivedBytes !== upload.sizeBytes) return res.status(409).json({ error: "全チャンクが届いていません", receivedBytes: upload.receivedBytes });
      const info = await stat(upload.filePath); if (info.size !== upload.sizeBytes) return res.status(409).json({ error: "アップロードサイズを確認できません" });
      const storageResponse = await fetch(upload.uploadUrl, { method: "PUT", headers: { "Content-Type": upload.mimeType, "Content-Length": String(upload.sizeBytes) }, body: createReadStream(upload.filePath), duplex: "half" } as unknown as RequestInit); if (!storageResponse.ok) throw new Error(`Storage upload failed (${storageResponse.status})`);
      await removeResumable(upload); res.json({ storageKey: upload.storageKey, stableUrl: upload.stableUrl, originalName: upload.originalName, mimeType: upload.mimeType, sizeBytes: upload.sizeBytes });
    } catch (e) { sendError(res, e); }
  });
  app.post("/api/podcast/media", requireAdmin, async (req, res) => {
    try {
      const storageKey = bodyString(req.body?.storageKey); const stableUrl = bodyString(req.body?.stableUrl); const originalName = bodyString(req.body?.originalName); const mimeType = bodyString(req.body?.mimeType).toLowerCase(); const sizeBytes = bodyNumber(req.body?.sizeBytes);
      if (!/^public\/podcast\/[a-f0-9-]+\.(mp3|wav)$/i.test(storageKey) || stableUrl !== `/manus-storage/${storageKey}` || !originalName || !AUDIO_TYPES[mimeType as keyof typeof AUDIO_TYPES] || !sizeBytes || sizeBytes <= 0 || sizeBytes > MAX_AUDIO_BYTES) return res.status(400).json({ error: "音声メタデータが不正です" });
      const media = await createMedia({ storageKey, stableUrl, originalName: originalName.slice(0, 255), mimeType, sizeBytes, durationSeconds: bodyNumber(req.body?.durationSeconds) });
      res.status(201).json(media);
    } catch (e) { sendError(res, e); }
  });

  app.get("/api/podcast/public", async (_req, res) => { try { const shows = (await listShows(false)).filter(s => s.status === "published"); const episodes = await listEpisodes({ publicOnly: true }); res.json({ shows, episodes }); } catch (e) { sendError(res, e); } });
  app.get("/api/podcast/public/:slug", async (req, res) => { try { const show = await getShowBySlug(req.params.slug, true); if (!show) return res.status(404).json({ error: "番組が見つかりません" }); res.json({ show, episodes: await listEpisodes({ publicOnly: true, showId: show.id }) }); } catch (e) { sendError(res, e); } });
  app.post("/api/podcast/episodes/:id/play", async (req, res) => { try { const episode = await getEpisodeById(Number(req.params.id)); if (!episode || episode.status !== "published" || !episode.showSlug) return res.status(404).json({ error: "エピソードが見つかりません" }); await incrementPlayCount(episode.id); res.json({ ok: true }); } catch (e) { sendError(res, e); } });

  app.get("/api/podcast/broadcast", async (_req, res) => { try { const broadcast = await getBroadcast(); const episode = broadcast.episodeId ? await getEpisodeById(broadcast.episodeId) : null; res.set("Cache-Control", "no-store, no-cache, must-revalidate").json({ ...broadcast, episode: episode?.status === "published" ? episode : null }); } catch (e) { sendError(res, e); } });
  app.post("/api/podcast/broadcast/start", requireAdmin, async (req, res) => { try { const broadcast = await startBroadcast(Number(req.body?.episodeId)); if (!broadcast) return res.status(400).json({ error: "公開済みエピソードを選択してください" }); const episode = await getEpisodeById(broadcast.episodeId!); res.json({ ...broadcast, episode }); } catch (e) { sendError(res, e); } });
  app.post("/api/podcast/broadcast/stop", requireAdmin, async (_req, res) => { try { res.json(await stopBroadcast()); } catch (e) { sendError(res, e); } });
  app.post("/api/podcast/presence", async (req, res) => { try { const clientId = bodyString(req.body?.clientId); if (!/^[a-zA-Z0-9_-]{12,80}$/.test(clientId)) return res.status(400).json({ error: "clientIdが不正です" }); res.json(await touchPodcastPresence(clientId)); } catch (e) { sendError(res, e); } });

  app.get(["/api/podcast/rss/:slug", "/podcast/rss/:slug"], async (req, res) => {
    try {
      const show = await getShowBySlug(req.params.slug, true); if (!show) return res.status(404).type("text").send("Feed not found");
      const episodes = await listEpisodes({ publicOnly: true, showId: show.id }); const origin = publicOrigin(req); const siteOrigin = process.env.PODCAST_PUBLIC_ORIGIN || "https://sqahia.github.io"; const cover = show.coverImageUrl ? `<itunes:image href="${escapeXml(show.coverImageUrl)}"/>` : "";
      const items = episodes.map(episode => { const stableUrl = episode.media?.stableUrl || ""; const mediaUrl = stableUrl.startsWith("http") ? stableUrl : `${origin}${stableUrl.startsWith("/manus-storage/") ? `/api/podcast/media/file/${stableUrl.slice("/manus-storage/".length)}` : stableUrl}`; return `<item><title>${escapeXml(episode.title)}</title><description>${escapeXml(episode.description)}</description><pubDate>${escapeXml(isoDate(episode.publishAt))}</pubDate><guid isPermaLink="false">sqahia-podcast-episode-${episode.id}</guid><enclosure url="${escapeXml(mediaUrl)}" length="${episode.media?.sizeBytes || 0}" type="${escapeXml(episode.media?.mimeType || "audio/mpeg")}"/><itunes:episodeType>full</itunes:episodeType></item>`; }).join("");
      const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel><title>${escapeXml(show.name)}</title><link>${escapeXml(`${siteOrigin}/podcast/show/${show.slug}`)}</link><description>${escapeXml(show.description)}</description>${cover}${items}</channel></rss>`;
      res.set("Content-Type", "application/rss+xml; charset=utf-8").set("Cache-Control", "public, max-age=120").send(xml);
    } catch (e) { sendError(res, e); }
  });
}

function cryptoRandomUuid() {
  return typeof globalThis.crypto?.randomUUID === "function" ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
