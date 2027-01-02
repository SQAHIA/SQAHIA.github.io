// CMSから編集できるページの本文とリンク
type Env = { DB: D1Database };
const j = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const KEYS = ["terms", "operator", "guide", "support", "staff"];
const ensure = (e: Env) => e.DB.prepare("CREATE TABLE IF NOT EXISTS podcast_pages (key TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, url TEXT, updatedAt TEXT NOT NULL DEFAULT (datetime('now')))").run();

export async function publicPages(r: Request, e: Env, p: string): Promise<Response | null> {
  if (p !== "/api/podcast/pages" || r.method !== "GET") return null;
  await ensure(e);
  return j((await e.DB.prepare("SELECT key,title,body,url,updatedAt FROM podcast_pages").all()).results);
}
// ログイン確認後に呼ぶ
export async function adminPages(r: Request, e: Env, p: string): Promise<Response | null> {
  const m = p.match(/^\/api\/podcast\/pages\/([a-z]+)$/);
  if (!m || r.method !== "PUT") return null;
  const d = (await r.json()) as { title?: string; body?: string; url?: string };
  const title = String(d.title || "").trim().slice(0, 100), body = String(d.body || "").slice(0, 20000), url = String(d.url || "").trim();
  if (!KEYS.includes(m[1]) || !title) return j({ error: "ページと見出しを指定してください" }, 400);
  if (url && !/^https:\/\/[^\s]+$/.test(url)) return j({ error: "リンクは https:// で始めてください" }, 400);
  await ensure(e);
  await e.DB.prepare("INSERT OR REPLACE INTO podcast_pages(key,title,body,url) VALUES(?,?,?,?)").bind(m[1], title, body, url || null).run();
  return j({ ok: true });
}
