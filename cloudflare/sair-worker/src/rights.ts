// 権利管理とスポンサー管理
type Env = { DB: D1Database };
const j = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const TABLES = [
  "CREATE TABLE IF NOT EXISTS podcast_rights (mediaId INTEGER PRIMARY KEY, creator TEXT, holder TEXT, broadcast INTEGER NOT NULL DEFAULT 0, podcast INTEGER NOT NULL DEFAULT 0, rebroadcast INTEGER NOT NULL DEFAULT 0, commercial INTEGER NOT NULL DEFAULT 0, expiresOn TEXT, sourceUrl TEXT, note TEXT)",
  "CREATE TABLE IF NOT EXISTS podcast_sponsors (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, logoUrl TEXT, siteUrl TEXT, startsOn TEXT, endsOn TEXT, credit TEXT, views INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS podcast_rights_policy (id INTEGER PRIMARY KEY, enforce INTEGER NOT NULL)"
];
const ensure = async (e: Env) => { for (const sql of TABLES) await e.DB.prepare(sql).run(); };
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const text = (v: unknown, max = 300) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const link = (v: unknown) => (/^https:\/\//.test(String(v || "")) ? String(v).slice(0, 500) : null);
const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : null);

// 「公開を止める」が有効なとき、許諾のない音声の公開と放送を拒否する
export async function rightsBlock(r: Request, e: Env, p: string): Promise<Response | null> {
  const start = p === "/api/podcast/broadcast/start", episode = p.match(/^\/api\/podcast\/episodes(?:\/(\d+))?$/);
  if ((!start && !episode) || (r.method !== "POST" && r.method !== "PATCH" && r.method !== "PUT")) return null;
  await ensure(e);
  const policy = await e.DB.prepare("SELECT enforce FROM podcast_rights_policy WHERE id=1").first<{ enforce: number }>();
  if (!policy?.enforce) return null;
  const d = (await r.clone().json().catch(() => ({}))) as { status?: string; mediaId?: number; episodeId?: number };
  if (!start && d.status !== "published") return null;
  const id = start ? Number(d.episodeId) : Number(episode![1] || 0);
  const mediaId = d.mediaId || (await e.DB.prepare("SELECT mediaId FROM podcast_episodes WHERE id=?").bind(id).first<{ mediaId: number }>())?.mediaId || 0;
  const right = await e.DB.prepare("SELECT broadcast,podcast,expiresOn FROM podcast_rights WHERE mediaId=?").bind(mediaId).first<{ broadcast: number; podcast: number; expiresOn: string | null }>();
  const ok = right && (start ? right.broadcast : right.podcast) && (!right.expiresOn || right.expiresOn >= today());
  return ok ? null : j({ error: (start ? "放送" : "Podcast配信") + "の許諾が未確認か期限切れです。権利管理で登録してください" }, 409);
}

export async function publicSponsors(r: Request, e: Env, p: string): Promise<Response | null> {
  const click = p.match(/^\/api\/podcast\/sponsors\/public\/(\d+)\/click$/);
  if (p !== "/api/podcast/sponsors/public" && !click) return null;
  await ensure(e);
  if (click) { await e.DB.prepare("UPDATE podcast_sponsors SET clicks=clicks+1 WHERE id=?").bind(Number(click[1])).run(); return j({ ok: true }); }
  const active = "(startsOn IS NULL OR startsOn<=?1) AND (endsOn IS NULL OR endsOn>=?1)";
  const list = (await e.DB.prepare("SELECT id,name,logoUrl,siteUrl,credit FROM podcast_sponsors WHERE " + active + " ORDER BY id").bind(today()).all()).results;
  if (list.length) await e.DB.prepare("UPDATE podcast_sponsors SET views=views+1 WHERE " + active).bind(today()).run();
  return j(list);
}

export async function adminRights(r: Request, e: Env, p: string): Promise<Response | null> {
  if (!/^\/api\/podcast\/(rights|sponsors)/.test(p)) return null;
  await ensure(e);
  if (p === "/api/podcast/rights" && r.method === "GET") return j({
    enforce: Boolean((await e.DB.prepare("SELECT enforce FROM podcast_rights_policy WHERE id=1").first<{ enforce: number }>())?.enforce), today: today(),
    items: (await e.DB.prepare("SELECT m.id AS mediaId,m.originalName,x.creator,x.holder,x.broadcast,x.podcast,x.rebroadcast,x.commercial,x.expiresOn,x.sourceUrl,x.note FROM podcast_media m LEFT JOIN podcast_rights x ON x.mediaId=m.id ORDER BY m.id DESC").all()).results });
  const d = r.method === "PUT" || r.method === "POST" ? ((await r.json()) as Record<string, unknown>) : {};
  if (p === "/api/podcast/rights" && r.method === "PUT") { await e.DB.prepare("INSERT INTO podcast_rights_policy(id,enforce) VALUES(1,?1) ON CONFLICT(id) DO UPDATE SET enforce=?1").bind(d.enforce ? 1 : 0).run(); return j({ ok: true }); }
  const one = p.match(/^\/api\/podcast\/rights\/(\d+)$/);
  if (one && r.method === "PUT") {
    await e.DB.prepare("INSERT OR REPLACE INTO podcast_rights(mediaId,creator,holder,broadcast,podcast,rebroadcast,commercial,expiresOn,sourceUrl,note) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(Number(one[1]), text(d.creator), text(d.holder), d.broadcast ? 1 : 0, d.podcast ? 1 : 0, d.rebroadcast ? 1 : 0, d.commercial ? 1 : 0, date(d.expiresOn), link(d.sourceUrl), text(d.note, 1000)).run();
    return j({ ok: true });
  }
  if (p === "/api/podcast/sponsors" && r.method === "GET") return j((await e.DB.prepare("SELECT * FROM podcast_sponsors ORDER BY id DESC").all()).results);
  if (p === "/api/podcast/sponsors" && r.method === "POST") {
    if (!text(d.name)) return j({ error: "スポンサー名を入力してください" }, 400);
    await e.DB.prepare("INSERT INTO podcast_sponsors(name,logoUrl,siteUrl,startsOn,endsOn,credit) VALUES(?,?,?,?,?,?)").bind(text(d.name), link(d.logoUrl), link(d.siteUrl), date(d.startsOn), date(d.endsOn), text(d.credit)).run();
    return j({ ok: true }, 201);
  }
  const sponsor = p.match(/^\/api\/podcast\/sponsors\/(\d+)$/);
  if (sponsor && r.method === "DELETE") { await e.DB.prepare("DELETE FROM podcast_sponsors WHERE id=?").bind(Number(sponsor[1])).run(); return j({ ok: true }); }
  return null;
}
