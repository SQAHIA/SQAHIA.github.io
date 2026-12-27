import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/components/CmsTools";

type Message = { id: number; kind: "letter" | "comment"; name: string; showName: string | null; body: string; status: string; reply: string | null; episodeTitle: string | null; createdAt: string };
const STATUS: Record<string, string> = { unread: "未読", read: "既読", adopted: "採用（コメントは公開）", hold: "保留", rejected: "却下" };
const field = "w-full rounded border border-white/30 bg-transparent p-3 text-base";

export function ListenerForm({ episodeId }: { episodeId?: number }) {
  const [kind, setKind] = useState("letter"); const [name, setName] = useState(""); const [showName, setShowName] = useState(""); const [body, setBody] = useState(""); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const [comments, setComments] = useState<Message[]>([]);
  useEffect(() => { setComments([]); if (episodeId) api(`/api/podcast/listener?episodeId=${episodeId}`).then(setComments).catch(() => undefined); }, [episodeId]);
  const send = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setNote("送信中…");
    try { await api("/api/podcast/listener", { method: "POST", body: JSON.stringify({ kind, episodeId, name, showName, body }) }); setBody(""); setNote(kind === "comment" ? "受け付けました。確認後に公開されます" : "お便りを受け付けました"); }
    catch (error) { setNote((error as Error).message); } finally { setBusy(false); }
  };
  return <section className="mx-auto my-8 max-w-2xl px-4"><h2 className="mb-3 text-xl font-bold">お便り・コメント</h2>
    <form onSubmit={send} className="grid gap-3">
      <select aria-label="種類" className={`${field} text-black bg-white`} value={kind} onChange={e => setKind(e.target.value)}><option value="letter">お便り（非公開）</option>{episodeId && <option value="comment">放送中の回へのコメント</option>}</select>
      <input aria-label="ラジオネーム" placeholder="ラジオネーム" required maxLength={40} className={field} value={name} onChange={e => setName(e.target.value)} />
      <input aria-label="番組名" placeholder="番組名（任意）" maxLength={80} className={field} value={showName} onChange={e => setShowName(e.target.value)} />
      <textarea aria-label="本文" placeholder="本文（連絡先などの個人情報は書かないでください）" required maxLength={1000} rows={4} className={field} value={body} onChange={e => setBody(e.target.value)} />
      <button type="submit" disabled={busy} className="rounded border p-3 font-bold">送信する</button>
      {note && <p role="status">{note}</p>}
    </form>
    {comments.map(c => <article key={c.id} className="mt-4 border-t border-white/20 pt-3"><strong>{c.name}</strong><p className="whitespace-pre-wrap">{c.body}</p>{c.reply && <p className="ml-4 whitespace-pre-wrap">S-AIR: {c.reply}</p>}</article>)}
  </section>;
}

export function Inbox() {
  const [items, setItems] = useState<Message[]>([]); const [filter, setFilter] = useState(""); const [note, setNote] = useState("");
  const load = useCallback(() => api("/api/podcast/messages").then(setItems).catch(e => setNote(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const change = (id: number, data: object, method = "PATCH") => api(`/api/podcast/messages/${id}`, { method, body: method === "PATCH" ? JSON.stringify(data) : undefined }).then(() => { setNote("保存しました"); load(); }).catch(e => setNote(e.message));
  const list = items.filter(m => `${m.showName ?? ""} ${m.episodeTitle ?? ""}`.includes(filter));
  return <section className="cms-panel"><div className="cms-panel-heading"><div><span>LISTENERS</span><h2>お便り・コメント（未読 {items.filter(m => m.status === "unread").length}件）</h2></div><button type="button" className="cms-text-link" onClick={load}>更新</button></div>
    <div className="cms-form"><label>番組・回で絞り込み<input value={filter} onChange={e => setFilter(e.target.value)} /></label></div>{note && <p role="status">{note}</p>}
    <div className="cms-list">{list.map(m => <div className="cms-list-row" key={m.id}><div style={{ flex: 1, minWidth: 220 }}><strong>{m.kind === "comment" ? "コメント" : "お便り"} / {m.name}</strong><small>{m.episodeTitle || m.showName || "番組指定なし"} / {m.createdAt} UTC</small><p style={{ whiteSpace: "pre-wrap" }}>{m.body}</p>{m.reply && <small>返信: {m.reply}</small>}</div>
      <select aria-label="状態" className="cms-inline-select" value={m.status} onChange={e => change(m.id, { status: e.target.value })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      {m.kind === "comment" && <button type="button" className="cms-secondary" onClick={() => { const reply = window.prompt("返信（公開されます）", m.reply ?? ""); if (reply !== null) change(m.id, { reply }); }}>返信</button>}
      <button type="button" className="cms-secondary" onClick={() => window.confirm("完全に削除しますか？") && change(m.id, {}, "DELETE")}>削除</button></div>)}{!list.length && <p>データなし</p>}</div></section>;
}
