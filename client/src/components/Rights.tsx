import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/components/CmsTools";

type Right = { mediaId: number; originalName: string; creator: string | null; holder: string | null; broadcast: number; podcast: number; rebroadcast: number; commercial: number; expiresOn: string | null; sourceUrl: string | null; note: string | null };
type Sponsor = { id: number; name: string; logoUrl: string | null; siteUrl: string | null; credit: string | null; startsOn?: string; endsOn?: string; views?: number; clicks?: number };
const USES = [["broadcast", "放送"], ["podcast", "Podcast配信"], ["rebroadcast", "再放送"], ["commercial", "商用利用"]] as const;

function RightRow({ item, today, onSaved }: { item: Right; today: string; onSaved: () => void }) {
  const [value, setValue] = useState(item); const [note, setNote] = useState("");
  const expired = Boolean(item.expiresOn && item.expiresOn < today);
  const save = (event: FormEvent) => { event.preventDefault(); api(`/api/podcast/rights/${item.mediaId}`, { method: "PUT", body: JSON.stringify(value) }).then(() => { setNote("保存しました"); onSaved(); }).catch(e => setNote(e.message)); };
  const input = (key: "creator" | "holder" | "expiresOn" | "sourceUrl" | "note", label: string, type = "text") => <label>{label}<input type={type} value={value[key] ?? ""} onChange={e => setValue({ ...value, [key]: e.target.value })} /></label>;
  return <details className="cms-list-row"><summary><strong>{item.originalName}</strong> {(expired || !item.broadcast || !item.podcast) && <span style={{ color: "#facc15" }}>⚠ {expired ? "期限切れ" : "未確認あり"}</span>}</summary>
    <form className="cms-form" onSubmit={save}>{input("creator", "制作者")}{input("holder", "権利者")}
      {USES.map(([key, label]) => <label key={key}><input type="checkbox" checked={Boolean(value[key])} onChange={e => setValue({ ...value, [key]: e.target.checked ? 1 : 0 })} /> {label}の許諾あり</label>)}
      {input("expiresOn", "許諾期限", "date")}{input("sourceUrl", "出典URL（https）", "url")}{input("note", "許諾資料の保管場所・メモ")}
      <button type="submit" className="cms-primary">保存</button>{note && <p role="status">{note}</p>}</form></details>;
}

export function RightsAdmin() {
  const [data, setData] = useState<{ enforce: boolean; today: string; items: Right[] } | null>(null); const [note, setNote] = useState("");
  const load = useCallback(() => api("/api/podcast/rights").then(setData).catch(e => setNote(e.message)), []);
  useEffect(() => { load(); }, [load]);
  return <section className="cms-panel"><div className="cms-panel-heading"><div><span>RIGHTS</span><h2>権利管理</h2></div></div>{note && <p>{note}</p>}
    {data && <div className="cms-list"><label><input type="checkbox" checked={data.enforce} onChange={e => api("/api/podcast/rights", { method: "PUT", body: JSON.stringify({ enforce: e.target.checked }) }).then(load)} /> 許諾が未確認・期限切れの音声は、公開と放送開始を止める</label>
      {data.items.map(x => <RightRow key={x.mediaId} item={x} today={data.today} onSaved={load} />)}{!data.items.length && <p>データなし</p>}</div>}</section>;
}

export function SponsorAdmin() {
  const empty = { name: "", logoUrl: "", siteUrl: "", startsOn: "", endsOn: "", credit: "" };
  const [items, setItems] = useState<Sponsor[]>([]); const [value, setValue] = useState(empty); const [note, setNote] = useState("");
  const load = useCallback(() => api("/api/podcast/sponsors").then(setItems).catch(e => setNote(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const create = (event: FormEvent) => { event.preventDefault(); api("/api/podcast/sponsors", { method: "POST", body: JSON.stringify(value) }).then(() => { setValue(empty); setNote("登録しました"); load(); }).catch(e => setNote(e.message)); };
  const fields = [["name", "スポンサー名", "text"], ["siteUrl", "公式サイト（https）", "url"], ["logoUrl", "ロゴ画像URL（https）", "url"], ["startsOn", "開始日", "date"], ["endsOn", "終了日", "date"], ["credit", "提供クレジット", "text"]] as const;
  return <section className="cms-panel"><div className="cms-panel-heading"><div><span>SPONSORS</span><h2>スポンサー管理</h2></div></div>
    <form className="cms-form" onSubmit={create}>{fields.map(([key, label, type]) => <label key={key}>{label}<input type={type} required={key === "name"} value={value[key]} onChange={e => setValue({ ...value, [key]: e.target.value })} /></label>)}<button type="submit" className="cms-primary">登録</button>{note && <p role="status">{note}</p>}</form>
    <div className="cms-list">{items.map(x => <div className="cms-list-row" key={x.id}><div><strong>{x.name}</strong><small>{x.startsOn || "開始日なし"} 〜 {x.endsOn || "終了日なし"} / 表示 {x.views} / クリック {x.clicks}</small></div><button type="button" className="cms-secondary" onClick={() => window.confirm("削除しますか？") && api(`/api/podcast/sponsors/${x.id}`, { method: "DELETE" }).then(load)}>削除</button></div>)}{!items.length && <p>データなし</p>}</div></section>;
}

export function SponsorCredits() {
  const [items, setItems] = useState<Sponsor[]>([]);
  useEffect(() => { api("/api/podcast/sponsors/public").then(setItems).catch(() => undefined); }, []);
  if (!items.length) return null;
  return <section className="mx-auto my-8 max-w-2xl px-4"><h2 className="text-sm font-bold">提供</h2>{items.map(x => <p key={x.id} className="mt-2">{x.logoUrl && <img src={x.logoUrl} alt="" className="mr-2 inline h-8" />}{x.siteUrl ? <a href={x.siteUrl} target="_blank" rel="noreferrer" className="underline" onClick={() => { api(`/api/podcast/sponsors/public/${x.id}/click`, { method: "POST" }).catch(() => undefined); }}>{x.name}</a> : x.name} {x.credit}</p>)}</section>;
}
