import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { usePages } from "@/lib/pages";
import { parseEpg, type Slot } from "@/lib/schedule";

const time = (date: string, value: string) => Date.parse(`${date}T${value.padStart(5, "0")}+09:00`);
export function slotRange(slot: Slot) {
  const from = time(slot.date, slot.start); let to = time(slot.date, slot.end);
  if (to <= from) to += 86_400_000;
  return [from, to] as const;
}

// 今日の番組表。放送状況と同じサーバー時刻と番組名で「再生中」を示す
export function Timetable({ offsetMs, playingTitle }: { offsetMs: number; playingTitle?: string }) {
  const [slots, setSlots] = useState<Slot[]>([]); const [now, setNow] = useState(Date.now());
  useEffect(() => {
    // 週間番組表と同じく、CMSに予定がなければサイト同梱の番組表を使う
    const read = (request: Promise<Response>) => request.then(r => (r.ok ? r.text() : "")).then(parseEpg).catch(() => [] as Slot[]);
    const load = async () => { const list = await read(apiFetch("/api/podcast/epg.txt", { cache: "no-store" })); setSlots(list.length ? list : await read(fetch("/s-air/epg.txt", { cache: "no-store" }))); };
    load(); const clock = window.setInterval(() => setNow(Date.now()), 10_000), reload = window.setInterval(load, 300_000);
    return () => { window.clearInterval(clock); window.clearInterval(reload); };
  }, []);
  const server = now + offsetMs, today = new Date(server + 9 * 3600_000).toISOString().slice(0, 10);
  const list = slots.filter(s => s.date === today || (slotRange(s)[0] <= server && server < slotRange(s)[1])).sort((a, b) => slotRange(a)[0] - slotRange(b)[0]);
  const byTitle = list.find(s => s.title === playingTitle);
  const current = byTitle ?? list.find(s => slotRange(s)[0] <= server && server < slotRange(s)[1]);
  return <aside className="min-w-0 border border-white/15 bg-[#0b1422] p-4" aria-label="今日の番組表">
    <h3 className="font-bold">今日の番組表</h3>
    {playingTitle && <p className="mt-2 text-sm text-[#22d7dc]">▶ 再生中: {playingTitle}</p>}
    <ol className="mt-3 max-h-80 overflow-y-auto">{list.map(s => <li key={s.date + s.start} aria-current={s === current ? "true" : undefined} className={`border-t border-white/10 px-2 py-2 text-sm ${s === current ? "bg-[#22d7dc]/15 text-white" : "text-white/60"}`}><span className="font-mono text-xs">{s.start}–{s.end}</span><br />{s.title}</li>)}</ol>
    {!list.length && <p className="mt-3 text-sm text-white/50">今日の予定は登録されていません</p>}
    <a href="/s-air/epg" className="mt-3 inline-block text-sm underline">週間番組表</a></aside>;
}

// 放送欄のすぐ下に置く。再生には重ならない
export function CoffeeCard() {
  const { pages } = usePages(); const page = pages.support;
  return <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-[#facc15]/70 bg-[#facc15]/10 p-5" aria-labelledby="coffee-title">
    <div className="min-w-0 flex-1 basis-64"><h2 id="coffee-title" className="text-xl font-bold text-[#facc15]">☕ {page.title}</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-white/85">{page.body}</p></div>
    {page.url ? <a href={page.url} target="_blank" rel="noreferrer" className="rounded-lg bg-[#facc15] px-6 py-3 font-bold text-[#07101c]">応援する</a> : <span className="rounded-lg border border-white/30 px-4 py-2 text-sm text-white/60">受付の準備中です</span>}</section>;
}

// スタッフ募集と各ページへのリンクは、ページの一番下に置く
export function SupportFooter() {
  const { pages } = usePages();
  return <section className="mx-auto mt-16 max-w-2xl border-t border-white/10 px-4 py-8 text-center text-sm text-white/60">
    {(["staff"] as const).map(key => <div key={key} className="mb-6"><h2 className="font-bold text-white/80">{pages[key].title}</h2><p className="mt-2 whitespace-pre-wrap">{pages[key].body}</p>
      {pages[key].url ? <a href={pages[key].url!} target="_blank" rel="noreferrer" className="mt-3 inline-block rounded border px-4 py-2 underline">スタッフに応募する</a> : <p className="mt-2 text-white/40">受付の準備中です</p>}</div>)}
    <p><a className="underline" href="/s-air/info#terms">利用規約</a> ・ <a className="underline" href="/s-air/info#operator">運営者情報</a> ・ <a className="underline" href="/s-air/info#guide">説明</a></p></section>;
}
