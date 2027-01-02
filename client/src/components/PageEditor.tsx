import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/components/CmsTools";
import { PAGE_KEYS, usePages, type PageKey } from "@/lib/pages";

export default function PageEditor() {
  const { pages, load } = usePages();
  const [key, setKey] = useState<PageKey>("terms"); const [value, setValue] = useState(pages.terms); const [note, setNote] = useState("");
  useEffect(() => { setValue(pages[key]); }, [key, pages]);
  const save = (event: FormEvent) => { event.preventDefault(); api(`/api/podcast/pages/${key}`, { method: "PUT", body: JSON.stringify(value) }).then(() => { setNote("保存しました。サイトはすぐに切り替わります"); void load(); }).catch(e => setNote(e.message)); };
  return <section className="cms-panel"><div className="cms-panel-heading"><div><span>PAGES</span><h2>ページ編集</h2></div><a className="cms-text-link" href={key === "support" || key === "staff" ? "/s-air" : `/s-air/info#${key}`} target="_blank" rel="noreferrer">ページを開く ↗</a></div>
    <form className="cms-form" onSubmit={save}>
      <label>編集するページ<select value={key} onChange={e => { setKey(e.target.value as PageKey); setNote(""); }}>{PAGE_KEYS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></label>
      <label>見出し<input required value={value.title} onChange={e => setValue({ ...value, title: e.target.value })} /></label>
      <label>本文<textarea rows={14} value={value.body} onChange={e => setValue({ ...value, body: e.target.value })} /></label>
      {(key === "support" || key === "staff") && <label>{key === "support" ? "寄付ページ" : "応募フォーム"}のURL（https）<input type="url" value={value.url ?? ""} onChange={e => setValue({ ...value, url: e.target.value })} /></label>}
      <button type="submit" className="cms-primary">保存して公開</button>{note && <p role="status">{note}</p>}</form></section>;
}
