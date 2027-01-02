import { adminPollsAndHistory } from "./polls";
import { adminDiscord } from "./discord";
import { adminPages } from "./pages";
import { adminRights } from "./rights";
import { adminListener } from "./listener";
// 放送設定、音声ライブラリ、番組の完全削除
type Env = { DB: D1Database; GITHUB_TOKEN?: string; GITHUB_REPO?: string; GITHUB_RELEASE_TAG?: string; IA_ACCESS_KEY?: string; IA_SECRET_KEY?: string };
const j = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

export type Settings = { timeSignal: boolean; signalMinutes: 30 | 60; endBehavior: "tone" | "repeat"; failover: boolean; silenceSeconds: number; fallbackMediaId: number | null; autoLoudness: boolean };
const DEFAULTS: Settings = { timeSignal: false, signalMinutes: 60, endBehavior: "tone", failover: true, silenceSeconds: 3, fallbackMediaId: null, autoLoudness: true };

async function ensure(e: Env) {
  await e.DB.prepare("CREATE TABLE IF NOT EXISTS podcast_settings (id INTEGER PRIMARY KEY, json TEXT NOT NULL)").run();
  await e.DB.prepare("CREATE TABLE IF NOT EXISTS podcast_media_info (mediaId INTEGER PRIMARY KEY, lufs REAL, peak REAL)").run();
}
export async function getSettings(e: Env): Promise<Settings> {
  await ensure(e);
  const row = await e.DB.prepare("SELECT json FROM podcast_settings WHERE id=1").first<{ json: string }>();
  return { ...DEFAULTS, ...(row ? JSON.parse(row.json) : {}) };
}
// 放送中の応答に、設定・予備音源・音量情報を付ける
export async function broadcastExtras(e: Env, mediaId: number | null) {
  const settings = await getSettings(e);
  const info = mediaId ? await e.DB.prepare("SELECT lufs,peak FROM podcast_media_info WHERE mediaId=?").bind(mediaId).first<{ lufs: number | null; peak: number | null }>() : null;
  const fallback = settings.fallbackMediaId ? await e.DB.prepare("SELECT stableUrl FROM podcast_media WHERE id=?").bind(settings.fallbackMediaId).first<{ stableUrl: string }>() : null;
  return { settings, loudness: info, fallbackUrl: fallback?.stableUrl ?? null };
}

async function deleteFiles(e: Env, key: string) {
  const fail = (what: string, status: number) => { throw new Error(what + " delete failed: " + status); };
  const ia = /^ia\/([a-z0-9-]+\/[a-f0-9-]+\.(?:mp3|wav))$/.exec(key);
  if (ia) {
    const res = await fetch("https://s3.us.archive.org/" + ia[1], { method: "DELETE", headers: { Authorization: "LOW " + e.IA_ACCESS_KEY + ":" + e.IA_SECRET_KEY, "x-archive-cascade-delete": "1" } });
    if (!res.ok && res.status !== 404) fail("Internet Archive", res.status);
    return;
  }
  const gh = (url: string, method = "GET") => fetch("https://api.github.com/repos/" + e.GITHUB_REPO + url, { method, headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + e.GITHUB_TOKEN, "User-Agent": "sqahia-sair-api" } });
  const remove = async (id: number) => { const res = await gh("/releases/assets/" + id, "DELETE"); if (!res.ok && res.status !== 404) fail("GitHub", res.status); };
  if (key.startsWith("parts/")) {
    const up = await e.DB.prepare("SELECT partsJson FROM podcast_uploads WHERE storageKey=?").bind(key).first<{ partsJson: string }>();
    for (const part of JSON.parse(up?.partsJson || "[]")) await remove(part.id);
    return;
  }
  const single = /^github\/([A-Za-z0-9._-]+)\/([a-f0-9-]+\.(?:mp3|wav))$/.exec(key);
  if (!single) return;
  const rel = await gh("/releases/tags/" + single[1]);
  if (rel.status === 404) return;
  if (!rel.ok) fail("GitHub", rel.status);
  const id = ((await rel.json()) as { id: number }).id;
  for (let page = 1; page <= 10; page++) {
    const res = await gh("/releases/" + id + "/assets?per_page=100&page=" + page);
    if (!res.ok) fail("GitHub", res.status);
    const assets = (await res.json()) as { id: number; name: string }[];
    const found = assets.find(a => a.name === single[2]);
    if (found) return remove(found.id);
    if (assets.length < 100) return;
  }
}

// 呼び出し元でログインを確認してから使う
export async function featureRoutes(r: Request, e: Env, p: string): Promise<Response | null> {
  const polls = await adminPollsAndHistory(r, e, p);
  if (polls) return polls;
  const discord = await adminDiscord(r, e, p);
  if (discord) return discord;
  const pages = await adminPages(r, e, p);
  if (pages) return pages;
  const rights = await adminRights(r, e, p);
  if (rights) return rights;
  const listener = await adminListener(r, e, p);
  if (listener) return listener;
  if (p === "/api/podcast/settings") {
    if (r.method === "GET") return j(await getSettings(e));
    if (r.method === "PUT") {
      const d = (await r.json()) as Partial<Settings>, old = await getSettings(e);
      const next: Settings = {
        timeSignal: Boolean(d.timeSignal ?? old.timeSignal), signalMinutes: Number(d.signalMinutes ?? old.signalMinutes) === 30 ? 30 : 60,
        endBehavior: (d.endBehavior ?? old.endBehavior) === "repeat" ? "repeat" : "tone", failover: Boolean(d.failover ?? old.failover),
        silenceSeconds: Math.min(30, Math.max(2, Number(d.silenceSeconds ?? old.silenceSeconds) || 3)),
        fallbackMediaId: d.fallbackMediaId === undefined ? old.fallbackMediaId : Number(d.fallbackMediaId) || null, autoLoudness: Boolean(d.autoLoudness ?? old.autoLoudness),
      };
      await e.DB.prepare("INSERT INTO podcast_settings(id,json) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json").bind(JSON.stringify(next)).run();
      return j(next);
    }
  }
  if (p === "/api/podcast/media" && r.method === "GET") {
    await ensure(e);
    return j((await e.DB.prepare("SELECT m.*,i.lufs,i.peak,(SELECT COUNT(*) FROM podcast_episodes ep WHERE ep.mediaId=m.id AND ep.status<>'archived') AS uses FROM podcast_media m LEFT JOIN podcast_media_info i ON i.mediaId=m.id ORDER BY m.id DESC").all()).results);
  }
  const info = p.match(/^\/api\/podcast\/media\/(\d+)\/info$/);
  if (info && r.method === "PUT") {
    await ensure(e);
    const id = Number(info[1]), d = (await r.json()) as { durationSeconds?: number; lufs?: number | null; peak?: number | null };
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    if (num(d.durationSeconds)) await e.DB.prepare("UPDATE podcast_media SET durationSeconds=? WHERE id=?").bind(Math.round(d.durationSeconds!), id).run();
    if (num(d.lufs) !== null) await e.DB.prepare("INSERT INTO podcast_media_info(mediaId,lufs,peak) VALUES(?,?,?) ON CONFLICT(mediaId) DO UPDATE SET lufs=excluded.lufs,peak=excluded.peak").bind(id, num(d.lufs), num(d.peak)).run();
    return j({ ok: true });
  }
  const media = p.match(/^\/api\/podcast\/media\/(\d+)$/);
  if (media && r.method === "DELETE") {
    await ensure(e);
    const id = Number(media[1]), row = await e.DB.prepare("SELECT storageKey FROM podcast_media WHERE id=?").bind(id).first<{ storageKey: string }>();
    if (!row) return j({ error: "音声が見つかりません" }, 404);
    const used = await e.DB.prepare("SELECT COUNT(*) AS n FROM podcast_episodes WHERE mediaId=? AND status<>'archived'").bind(id).first<{ n: number }>();
    if (Number(used?.n)) return j({ error: "エピソードで使用中です。先にエピソードをアーカイブしてください" }, 409);
    await deleteFiles(e, row.storageKey);
    await e.DB.prepare("UPDATE podcast_broadcast SET status='off_air',episodeId=NULL,startedAt=NULL WHERE episodeId IN (SELECT id FROM podcast_episodes WHERE mediaId=?)").bind(id).run();
    for (const sql of ["DELETE FROM podcast_episodes WHERE mediaId=?", "DELETE FROM podcast_media_info WHERE mediaId=?", "DELETE FROM podcast_media WHERE id=?"]) await e.DB.prepare(sql).bind(id).run();
    await e.DB.prepare("DELETE FROM podcast_uploads WHERE storageKey=?").bind(row.storageKey).run();
    return j({ ok: true });
  }
  const show = p.match(/^\/api\/podcast\/shows\/(\d+)\/permanent$/);
  if (show && r.method === "DELETE") {
    const id = Number(show[1]);
    await e.DB.prepare("UPDATE podcast_broadcast SET status='off_air',episodeId=NULL,startedAt=NULL WHERE episodeId IN (SELECT id FROM podcast_episodes WHERE showId=?)").bind(id).run();
    await e.DB.prepare("DELETE FROM podcast_episodes WHERE showId=?").bind(id).run();
    await e.DB.prepare("DELETE FROM podcast_shows WHERE id=?").bind(id).run();
    return j({ ok: true });
  }
  return null;
}
