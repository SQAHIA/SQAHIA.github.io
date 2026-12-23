import { useEffect, useState } from "react";
import { Check, Download, FileText, Plus, RefreshCw, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api";

const TEMPLATE = "# S-AIR EPG v1\n# 1行につき1番組を記述します。\n# DATE|START|END|TITLE|DESCRIPTION|GENRE\n# 日付: YYYY-MM-DD / 時刻: 24時間表記 HH:MM\n";
type Draft = { date: string; start: string; end: string; title: string; description: string; genre: string };
const emptyDraft = (): Draft => ({ date: new Date().toLocaleDateString("sv-SE"), start: "07:00", end: "07:30", title: "", description: "", genre: "" });

async function request(path: string, options?: RequestInit) {
  const response = await apiFetch(path, { ...options, headers: { "Content-Type": "application/json", ...(options?.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(body.error || "EPGの読み込みに失敗しました") as Error & { details?: string[] }; error.details = Array.isArray(body.details) ? body.details : []; throw error; }
  return body;
}

export default function PodcastEpgEditor() {
  const [content, setContent] = useState(TEMPLATE);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [details, setDetails] = useState<string[]>([]);
  const [file, setFile] = useState("");

  const load = async () => {
    setBusy(true); setError(""); setDetails([]);
    try { const result = await request("/api/podcast/epg"); setContent(typeof result.content === "string" ? result.content : TEMPLATE); setLoaded(true); setNotice("サーバー上のEPGを読み込みました"); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, []);

  const addRow = () => {
    if (!draft.title.trim()) { setError("番組名を入力してください"); return; }
    const line = [draft.date, draft.start, draft.end, draft.title, draft.description, draft.genre].map(value => value.replace(/\|/g, "／").replace(/[\r\n]+/g, " ")).join("|");
    setContent(previous => `${previous.replace(/\s*$/, "")}\n${line}\n`);
    setDraft({ ...emptyDraft(), date: draft.date, start: draft.end });
    setError(""); setNotice("番組行を追加しました。保存するとEPGへ反映されます");
  };
  const save = async () => {
    setBusy(true); setError(""); setDetails([]); setNotice("");
    try { const result = await request("/api/podcast/epg", { method: "PUT", body: JSON.stringify({ content }) }); setContent(result.content); setNotice("EPGを保存しました。S-AIR番組表に反映されます"); }
    catch (e) { const err = e as Error & { details?: string[] }; setError(err.message); if (Array.isArray(err.details)) setDetails(err.details); }
    finally { setBusy(false); }
  };
  const importFile = async (selected?: File) => {
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".txt")) { setError("TXTファイルを選択してください"); return; }
    setContent(await selected.text()); setFile(selected.name); setError(""); setNotice("TXTを読み込みました。内容を確認して保存してください");
  };
  const download = () => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "epg.txt"; anchor.click(); URL.revokeObjectURL(url);
  };

  return <section className="cms-panel mt-8">
    <div className="cms-panel-heading"><div><span>06 / S-AIR PROGRAM GUIDE</span><h2>EPG番組表エディター</h2></div><FileText size={19} className="text-[#22d7dc]" /></div>
    <p className="cms-note-inline">番組をフォームから追加するか、TXTを直接編集できます。保存先はPodcast CMSのデータベースです。保存後、S-AIRの番組表に反映されます。</p>
    <div className="cms-form mt-6 grid gap-4 rounded-sm border border-white/10 bg-white/[.025] p-4 md:grid-cols-3">
      <label>放送日<input type="date" value={draft.date} onChange={e => setDraft({ ...draft, date: e.target.value })} /></label>
      <div className="grid grid-cols-2 gap-3"><label>開始時刻<input type="time" value={draft.start} onChange={e => setDraft({ ...draft, start: e.target.value })} /></label><label>終了時刻<input type="time" value={draft.end} onChange={e => setDraft({ ...draft, end: e.target.value })} /></label></div>
      <label>番組名<input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder="番組タイトル" /></label>
      <label className="md:col-span-2">番組説明<input value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} placeholder="番組の概要（任意）" /></label>
      <label>ジャンル<input value={draft.genre} onChange={e => setDraft({ ...draft, genre: e.target.value })} placeholder="TALK / MUSIC など" /></label>
      <div className="flex items-end"><button type="button" className="cms-primary w-full" onClick={addRow}><Plus size={16} />番組行を追加</button></div>
    </div>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><div><strong className="text-sm">TXTデータ</strong><p className="mt-1 text-[11px] text-white/45">DATE|START|END|TITLE|DESCRIPTION|GENRE</p></div><div className="flex flex-wrap gap-2"><label className="cms-secondary cursor-pointer"><Upload size={15} />TXTを読み込む<input type="file" accept=".txt,text/plain" className="hidden" onChange={e => void importFile(e.target.files?.[0])} /></label><button type="button" className="cms-secondary" onClick={download}><Download size={15} />TXTを書き出す</button><button type="button" className="cms-secondary" onClick={() => void load()} disabled={busy}><RefreshCw size={15} />再読込</button></div></div>
    <textarea className="mt-3 min-h-[280px] w-full resize-y border border-white/15 bg-[#070d18] p-4 font-mono text-xs leading-6 text-white/85 outline-none focus:border-[#22d7dc]" spellCheck={false} value={content} onChange={e => setContent(e.target.value)} aria-label="EPG TXT本文" />
    {file && <p className="mt-2 text-[11px] text-white/45">読み込みファイル: {file}</p>}
    {notice && <p className="mt-3 flex items-center gap-2 text-xs text-[#22d7dc]"><Check size={14} />{notice}</p>}
    {error && <div className="cms-error mt-3">{error}{details.length > 0 && <ul className="mt-2 list-disc pl-5">{details.map((item, i) => <li key={i}>{item}</li>)}</ul>}</div>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-[11px] text-white/45">{loaded ? "サーバーとの接続済み" : "読み込み状態を確認してください"} · TXT / UTF-8</p><button type="button" className="cms-primary" onClick={() => void save()} disabled={busy || !loaded}><Check size={16} />{busy ? "処理中..." : "EPGを保存・公開"}</button></div>
    <a className="mt-4 inline-flex text-xs text-[#22d7dc] underline underline-offset-4" href="/s-air/epg">S-AIR EPGを確認 ↗</a>
  </section>;
}
