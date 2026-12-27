// お便り（非公開）とコメント（採用したものだけ公開）
type Env = { DB: D1Database };
const j = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const STATUSES = ["unread", "read", "adopted", "hold", "rejected"];
const ensure = (e: Env) => e.DB.prepare("CREATE TABLE IF NOT EXISTS podcast_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, episodeId INTEGER, name TEXT NOT NULL, showName TEXT, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'unread', reply TEXT, createdAt TEXT NOT NULL DEFAULT (datetime('now')))").run();

export async function publicListener(r: Request, e: Env, u: URL): Promise<Response | null> {
  if (u.pathname !== "/api/podcast/listener") return null;
  await ensure(e);
  if (r.method === "GET") return j((await e.DB.prepare("SELECT id,name,body,reply,createdAt FROM podcast_messages WHERE kind='comment' AND status='adopted' AND episodeId=? ORDER BY id DESC LIMIT 50").bind(Number(u.searchParams.get("episodeId")) || 0).all()).results);
  if (r.method !== "POST") return j({ error: "Not found" }, 404);
  const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = d.kind === "comment" ? "comment" : "letter", name = text(d.name, 40), body = text(d.body, 1000);
  if (!name || !body) return j({ error: "ラジオネームと本文を入力してください" }, 400);
  // 同じ接続元は10分に3件まで
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(r.headers.get("CF-Connecting-IP") || "unknown"));
  const key = "msg:" + Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join(""), now = Math.floor(Date.now() / 1000);
  const row = await e.DB.prepare("INSERT INTO podcast_login_attempts(ipHash,count,resetAt) VALUES(?1,1,?2+600) ON CONFLICT(ipHash) DO UPDATE SET count=CASE WHEN resetAt>?2 THEN count+1 ELSE 1 END, resetAt=CASE WHEN resetAt>?2 THEN resetAt ELSE ?2+600 END RETURNING count").bind(key, now).first<{ count: number }>();
  if (Number(row?.count) > 3) return j({ error: "投稿が続いています。10分ほど待ってください" }, 429);
  let episodeId: number | null = null;
  if (kind === "comment") {
    const episode = await e.DB.prepare("SELECT id FROM podcast_episodes WHERE id=? AND status='published'").bind(Number(d.episodeId) || 0).first<{ id: number }>();
    if (!episode) return j({ error: "コメントできるエピソードがありません" }, 400);
    episodeId = episode.id;
  }
  await e.DB.prepare("INSERT INTO podcast_messages(kind,episodeId,name,showName,body) VALUES(?,?,?,?,?)").bind(kind, episodeId, name, text(d.showName, 80) || null, body).run();
  return j({ ok: true }, 201);
}

// 呼び出し元でログインを確認してから使う
export async function adminListener(r: Request, e: Env, p: string): Promise<Response | null> {
  const match = p.match(/^\/api\/podcast\/messages(?:\/(\d+))?$/);
  if (!match) return null;
  await ensure(e);
  const id = Number(match[1]);
  if (!id && r.method === "GET") return j((await e.DB.prepare("SELECT m.*,ep.title AS episodeTitle FROM podcast_messages m LEFT JOIN podcast_episodes ep ON ep.id=m.episodeId ORDER BY m.id DESC LIMIT 200").all()).results);
  if (id && r.method === "PATCH") {
    const d = (await r.json()) as { status?: string; reply?: string };
    if (d.status && STATUSES.includes(d.status)) await e.DB.prepare("UPDATE podcast_messages SET status=? WHERE id=?").bind(d.status, id).run();
    if (typeof d.reply === "string") await e.DB.prepare("UPDATE podcast_messages SET reply=? WHERE id=?").bind(text(d.reply, 1000) || null, id).run();
    return j({ ok: true });
  }
  if (id && r.method === "DELETE") { await e.DB.prepare("DELETE FROM podcast_messages WHERE id=?").bind(id).run(); return j({ ok: true }); }
  return null;
}
