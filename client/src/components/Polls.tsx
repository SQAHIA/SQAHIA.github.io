import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/components/CmsTools";

type Poll = { id: number; question: string; options: string[]; open?: boolean; results?: number[] | null; votes?: number[]; episodeTitle?: string | null };

export function PollBox({ episodeId }: { episodeId: number }) {
  const [poll, setPoll] = useState<Poll | null>(null); const [note, setNote] = useState("");
  const load = useCallback(() => api(`/api/podcast/poll?episodeId=${episodeId}`).then(setPoll).catch(() => undefined), [episodeId]);
  useEffect(() => { setPoll(null); setNote(""); load(); }, [load]);
  if (!poll) return null;
  const vote = (choice: number) => api("/api/podcast/poll", { method: "POST", body: JSON.stringify({ pollId: poll.id, choice }) }).then(() => { setNote("投票しました"); load(); }).catch(e => setNote(e.message));
  return <section className="mx-auto my-8 max-w-2xl px-4"><h2 className="mb-3 text-xl font-bold">{poll.question}</h2>
    <div className="grid gap-2">{poll.options.map((o, i) => <button type="button" key={i} disabled={!poll.open} className="rounded border p-3 text-left" onClick={() => vote(i)}>{o}{poll.results ? `（${poll.results[i]}票）` : ""}</button>)}</div>
    {!poll.open && <p>投票は終了しました</p>}{note && <p role="status">{note}</p>}</section>;
}

export function PollAdmin({ episodes }: { episodes: { id: number; title: string }[] }) {
  const [items, setItems] = useState<Poll[]>([]); const [note, setNote] = useState("");
  const [episodeId, setEpisodeId] = useState(""); const [question, setQuestion] = useState("今回の番組はいかがでしたか？"); const [options, setOptions] = useState("とても良かった\n良かった\n普通\n改善してほしい"); const [closes, setCloses] = useState(""); const [showResults, setShowResults] = useState(false);
  const load = useCallback(() => api("/api/podcast/polls").then(setItems).catch(e => setNote(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const create = (event: FormEvent) => { event.preventDefault(); api("/api/podcast/polls", { method: "POST", body: JSON.stringify({ episodeId: Number(episodeId), question, options: options.split("\n"), closesAt: closes ? new Date(closes).toISOString() : null, showResults }) }).then(() => { setNote("作成しました"); load(); }).catch(e => setNote(e.message)); };
  return <section className="cms-panel"><div className="cms-panel-heading"><div><span>POLLS</span><h2>アンケート</h2></div></div>
    <form className="cms-form" onSubmit={create}>
      <label>対象の回<select required value={episodeId} onChange={e => setEpisodeId(e.target.value)}><option value="">選択</option>{episodes.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
      <label>質問<input required value={question} onChange={e => setQuestion(e.target.value)} /></label>
      <label>選択肢（1行に1つ、6つまで）<textarea rows={4} value={options} onChange={e => setOptions(e.target.value)} /></label>
      <label>締切（任意）<input type="datetime-local" value={closes} onChange={e => setCloses(e.target.value)} /></label>
      <label><input type="checkbox" checked={showResults} onChange={e => setShowResults(e.target.checked)} /> 結果を公開する</label>
      <button type="submit" className="cms-primary">作成</button>{note && <p role="status">{note}</p>}</form>
    <div className="cms-list">{items.map(p => <div className="cms-list-row" key={p.id}><div><strong>{p.question}</strong><small>{p.episodeTitle} / {p.options.map((o, i) => `${o}: ${p.votes?.[i] ?? 0}票`).join("、")}</small></div><button type="button" className="cms-secondary" onClick={() => window.confirm("削除しますか？") && api(`/api/podcast/polls/${p.id}`, { method: "DELETE" }).then(load)}>削除</button></div>)}{!items.length && <p>データなし</p>}</div></section>;
}

type Entry = { id: number; action: string; beforeText: string | null; createdAt: string };
export function History() {
  const [items, setItems] = useState<Entry[]>([]); const [note, setNote] = useState("");
  const load = useCallback(() => api("/api/podcast/history").then(setItems).catch(e => setNote(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const restore = (content: string) => window.confirm("番組表をこの変更の前の状態に戻しますか？") && api("/api/podcast/epg", { method: "PUT", body: JSON.stringify({ content }) }).then(() => { setNote("復元しました"); load(); }).catch(e => setNote(e.message));
  return <section className="cms-panel"><div className="cms-panel-heading"><div><span>HISTORY</span><h2>操作履歴</h2></div><button type="button" className="cms-text-link" onClick={load}>更新</button></div>{note && <p role="status">{note}</p>}
    <div className="cms-list">{items.map(x => <div className="cms-list-row" key={x.id}><div><strong>{x.action}</strong><small>{x.createdAt} UTC</small>{x.beforeText !== null && <details><summary>変更前の番組表</summary><pre style={{ whiteSpace: "pre-wrap" }}>{x.beforeText}</pre></details>}</div>{x.beforeText && <button type="button" className="cms-secondary" onClick={() => restore(x.beforeText!)}>復元</button>}</div>)}{!items.length && <p>データなし</p>}</div></section>;
}
