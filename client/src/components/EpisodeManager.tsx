import { useState, type ReactNode } from "react";
import { apiUrl } from "@/lib/api";
import { api } from "@/components/CmsTools";
import type { PodcastEpisode } from "@/components/PodcastPlayer";

// APIはエピソードの全列を返す
type Episode = PodcastEpisode & { showId?: number; mediaId?: number; showName?: string; description?: string | null; episodeNumber?: number | null; category?: string | null; publishAt?: string | null };
type Show = { id: number; name: string; slug: string; status: string };
const LABELS: Record<string, string> = { draft: "下書き", private: "非公開", published: "公開", archived: "アーカイブ" };
// 公開日時はUTCで保存されている
const scheduled = (e: Episode) => e.status === "published" && Boolean(e.publishAt) && Date.parse(e.publishAt!.replace(" ", "T").replace(/Z?$/, "Z")) > Date.now();

export default function EpisodeManager({ episodes: source, shows, onChanged, renderRow }: { episodes: PodcastEpisode[]; shows: Show[]; onChanged: () => void; renderRow: (episode: PodcastEpisode) => ReactNode }) {
  const [query, setQuery] = useState(""); const [filter, setFilter] = useState("all"); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const episodes = source as Episode[];
  const word = query.trim().toLowerCase();
  const list = episodes.filter(e => (filter === "all" || (filter === "scheduled" ? scheduled(e) : e.status === filter)) && `${e.title} ${e.description ?? ""} ${e.showName ?? ""}`.toLowerCase().includes(word));
  const duplicate = async (e: Episode) => {
    setBusy(true); setNote("複製中…");
    try {
      await api("/api/podcast/episodes", { method: "POST", body: JSON.stringify({ showId: e.showId, mediaId: e.mediaId ?? (e.media as { id?: number } | undefined)?.id, title: `${e.title}（コピー）`, description: e.description ?? "", episodeNumber: e.episodeNumber ?? null, category: e.category ?? null, status: "draft" }) });
      setNote("下書きとして複製しました"); onChanged();
    } catch (error) { setNote((error as Error).message); } finally { setBusy(false); }
  };
  const copy = (url: string) => navigator.clipboard.writeText(url).then(() => setNote("RSSのURLをコピーしました"), () => setNote("コピーできません。URLを選択してコピーしてください"));
  return <>
    <section className="cms-panel"><div className="cms-panel-heading"><div><span>RSS / InDaily</span><h2>RSSフィード</h2></div></div><div className="cms-list">
      {shows.filter(s => s.status === "published").map(s => { const url = apiUrl(`/api/podcast/rss/${encodeURIComponent(s.slug)}`); const wav = episodes.some(e => e.showId === s.id && e.status === "published" && e.media?.mimeType !== "audio/mpeg");
        return <div className="cms-list-row" key={s.id}><div><strong>{s.name}</strong><small style={{ overflowWrap: "anywhere" }}>{url}</small>{wav && <small style={{ color: "#facc15" }}>⚠ WAVの回があります。配信サービスによっては受け付けないため、MP3を推奨します</small>}</div><button type="button" className="cms-secondary" onClick={() => copy(url)}>URLをコピー</button></div>; })}
      {!shows.some(s => s.status === "published") && <p>公開中の番組はありません</p>}</div></section>
    <section className="cms-panel"><div className="cms-panel-heading"><div><span>EPISODES / InDaily</span><h2>エピソード管理</h2></div></div>
      <div className="cms-form"><label>検索<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="タイトル・説明・番組名" /></label>
        <label>状態<select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">すべて</option>{Object.entries(LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}<option value="scheduled">公開予約</option></select></label></div>
      {note && <p role="status">{note}</p>}
      <div className="cms-list">{list.map(e => <div key={e.id}>{renderRow(e)}<button type="button" className="cms-secondary" disabled={busy} onClick={() => duplicate(e)}>複製</button></div>)}{!list.length && <p>データなし</p>}</div></section>
  </>;
}
