// アンケートと操作履歴
type Env = { DB: D1Database };
const j = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const TABLES = [
  "CREATE TABLE IF NOT EXISTS podcast_polls (id INTEGER PRIMARY KEY AUTOINCREMENT, episodeId INTEGER NOT NULL, question TEXT NOT NULL, options TEXT NOT NULL, closesAt TEXT, showResults INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS podcast_votes (pollId INTEGER NOT NULL, voter TEXT NOT NULL, choice INTEGER NOT NULL, PRIMARY KEY(pollId,voter))",
  "CREATE TABLE IF NOT EXISTS podcast_history (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, beforeText TEXT, createdAt TEXT NOT NULL DEFAULT (datetime('now')))"
];
const ensure = async (e: Env) => { for (const sql of TABLES) await e.DB.prepare(sql).run(); };
type Poll = { id: number; episodeId: number; question: string; options: string; closesAt: string | null; showResults: number };
async function counts(e: Env, poll: Poll) {
  const options = JSON.parse(poll.options) as string[];
  const rows = (await e.DB.prepare("SELECT choice,COUNT(*) AS n FROM podcast_votes WHERE pollId=? GROUP BY choice").bind(poll.id).all<{ choice: number; n: number }>()).results;
  return options.map((_, i) => Number(rows.find(r => r.choice === i)?.n || 0));
}
const open = (p: Poll) => !p.closesAt || Date.parse(p.closesAt) > Date.now();

export async function publicPoll(r: Request, e: Env, u: URL): Promise<Response | null> {
  if (u.pathname !== "/api/podcast/poll") return null;
  await ensure(e);
  if (r.method === "GET") {
    const p = await e.DB.prepare("SELECT * FROM podcast_polls WHERE episodeId=? ORDER BY id DESC LIMIT 1").bind(Number(u.searchParams.get("episodeId")) || 0).first<Poll>();
    return j(p ? { id: p.id, question: p.question, options: JSON.parse(p.options), open: open(p), results: p.showResults ? await counts(e, p) : null } : null);
  }
  const d = (await r.json().catch(() => ({}))) as { pollId?: number; choice?: number };
  const p = await e.DB.prepare("SELECT p.* FROM podcast_polls p JOIN podcast_episodes ep ON ep.id=p.episodeId WHERE p.id=? AND ep.status='published'").bind(Number(d.pollId) || 0).first<Poll>();
  const choice = Number(d.choice);
  if (r.method !== "POST" || !p || !open(p) || !Number.isInteger(choice) || choice < 0 || choice >= JSON.parse(p.options).length) return j({ error: "投票できません" }, 400);
  // 同じ接続元は1回だけ
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(p.id + ":" + (r.headers.get("CF-Connecting-IP") || "unknown")));
  const voter = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  const x = await e.DB.prepare("INSERT OR IGNORE INTO podcast_votes(pollId,voter,choice) VALUES(?,?,?)").bind(p.id, voter, choice).run();
  return x.meta.changes ? j({ ok: true }, 201) : j({ error: "投票済みです" }, 409);
}

// ログイン確認後すぐに呼ぶ。管理操作を記録し、番組表は変更前の内容も残す
export async function recordAdmin(r: Request, e: Env, p: string) {
  if (!p.startsWith("/api/podcast/") || r.method === "GET" || r.method === "HEAD" || /multipart\/[^/]+\/\d+$/.test(p)) return;
  await ensure(e);
  const before = p === "/api/podcast/epg" ? (await e.DB.prepare("SELECT content FROM podcast_epg WHERE id=1").first<{ content: string }>())?.content ?? "" : null;
  await e.DB.prepare("INSERT INTO podcast_history(action,beforeText) VALUES(?,?)").bind(r.method + " " + p, before).run();
  await e.DB.prepare("DELETE FROM podcast_history WHERE id<=(SELECT MAX(id) FROM podcast_history)-500").run();
}

export async function adminPollsAndHistory(r: Request, e: Env, p: string): Promise<Response | null> {
  await ensure(e);
  if (p === "/api/podcast/history" && r.method === "GET") return j((await e.DB.prepare("SELECT * FROM podcast_history ORDER BY id DESC LIMIT 100").all()).results);
  if (p === "/api/podcast/polls" && r.method === "GET") {
    const list = (await e.DB.prepare("SELECT p.*,ep.title AS episodeTitle FROM podcast_polls p LEFT JOIN podcast_episodes ep ON ep.id=p.episodeId ORDER BY p.id DESC").all<Poll>()).results;
    return j(await Promise.all(list.map(async x => ({ ...x, options: JSON.parse(x.options), votes: await counts(e, x) }))));
  }
  if (p === "/api/podcast/polls" && r.method === "POST") {
    const d = (await r.json()) as { episodeId?: number; question?: string; options?: string[]; closesAt?: string | null; showResults?: boolean };
    const options = (d.options || []).map(o => String(o).trim().slice(0, 80)).filter(Boolean).slice(0, 6), question = String(d.question || "").trim().slice(0, 200);
    if (!question || options.length < 2 || !Number(d.episodeId)) return j({ error: "回、質問、2つ以上の選択肢が必要です" }, 400);
    await e.DB.prepare("INSERT INTO podcast_polls(episodeId,question,options,closesAt,showResults) VALUES(?,?,?,?,?)").bind(Number(d.episodeId), question, JSON.stringify(options), d.closesAt || null, d.showResults ? 1 : 0).run();
    return j({ ok: true }, 201);
  }
  const one = p.match(/^\/api\/podcast\/polls\/(\d+)$/);
  if (one && r.method === "DELETE") {
    await e.DB.prepare("DELETE FROM podcast_votes WHERE pollId=?").bind(Number(one[1])).run();
    await e.DB.prepare("DELETE FROM podcast_polls WHERE id=?").bind(Number(one[1])).run();
    return j({ ok: true });
  }
  return null;
}
