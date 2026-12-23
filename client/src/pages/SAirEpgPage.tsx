import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Radio } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useEffect, useMemo, useState } from "react";

type Program = { date: string; start: string; end: string; title: string; description: string; genre: string };
const dayFormatter = new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric", weekday: "short" });
const monthFormatter = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long" });

function startOfWeek(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  value.setDate(value.getDate() - ((value.getDay() + 6) % 7));
  return value;
}
function addDays(date: Date, days: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + days);
  return value;
}
function parseEpg(text: string): Program[] {
  const programs: Program[] = [];
  for (const rawLine of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const fields = line.split("|").map(value => value.trim());
    if (fields.length < 5) continue;
    const [date, start, end, title, description = "", genre = ""] = fields;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(?::\d{2})?$/.test(start) || !/^\d{2}:\d{2}(?::\d{2})?$/.test(end) || !title) continue;
    programs.push({ date, start, end, title, description, genre });
  }
  return programs.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}
function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function SAirEpgPage() {
  const [weekOffset, setWeekOffset] = useState(0);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const weekStart = useMemo(() => {
    const monday = startOfWeek(new Date());
    monday.setDate(monday.getDate() + weekOffset * 7);
    return monday;
  }, [weekOffset]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)), [weekStart]);
  const todayKey = dateKey(new Date());

  useEffect(() => {
    let active = true;
    apiFetch("/api/podcast/epg.txt", { cache: "no-store" })
      .then(response => {
        if (!response.ok) throw new Error(`EPG text could not be loaded (${response.status})`);
        return response.text();
      })
      .catch(() => fetch("/s-air/epg.txt", { cache: "no-store" }).then(response => {
        if (!response.ok) throw new Error(`Static EPG fallback could not be loaded (${response.status})`);
        return response.text();
      }))
      .then(async content => {
        const apiPrograms = parseEpg(content);
        if (apiPrograms.length > 0) return apiPrograms;
        const fallback = await fetch("/s-air/epg.txt", { cache: "no-store" });
        if (!fallback.ok) throw new Error(`Static EPG fallback could not be loaded (${fallback.status})`);
        return parseEpg(await fallback.text());
      })
      .then(parsed => {
        if (!active) return;
        setPrograms(parsed);
        setLoadState("ready");
      })
      .catch(() => {
        if (active) setLoadState("error");
      });
    return () => { active = false; };
  }, []);

  const programsByDate = useMemo(() => {
    const result = new Map<string, Program[]>();
    for (const program of programs) {
      const current = result.get(program.date) ?? [];
      current.push(program);
      result.set(program.date, current);
    }
    return result;
  }, [programs]);

  return (
    <div className="min-h-screen bg-[#070d18] text-white selection:bg-[#22d7dc] selection:text-[#07101c]">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#070d18]/92 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-[1520px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <a href="/s-air" className="flex items-center gap-3" aria-label="S-AIRへ戻る">
            <img src="/manus-storage/sqahia-logo-official_8e289d78.png" alt="SQAHIA Digital" className="official-logo h-10 w-10 object-contain" />
            <span className="font-display text-sm font-bold tracking-[-.05em]">SQAHIA <span className="font-mono text-[8px] font-normal tracking-[.18em] text-white/50">DIGITAL</span></span>
          </a>
          <nav className="flex items-center gap-5 font-mono text-[10px] tracking-[.1em]">
            <a href="/s-air" className="text-white/65 transition-colors hover:text-[#22d7dc]">S-AIR</a>
            <span className="text-[#22d7dc]">EPG</span>
            <a href="/podcast" className="hidden text-white/65 transition-colors hover:text-[#22d7dc] sm:inline">PODCAST</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "linear-gradient(rgba(34,215,220,.12) 1px, transparent 1px),linear-gradient(90deg,rgba(34,215,220,.12) 1px,transparent 1px)", backgroundSize: "72px 72px" }} />
          <div className="relative mx-auto max-w-[1520px] px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
            <p className="font-mono text-[10px] tracking-[.16em] text-[#22d7dc]">07 / S-AIR / ELECTRONIC PROGRAM GUIDE</p>
            <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px] lg:items-end">
              <div>
                <h1 className="font-display text-[clamp(3.5rem,9vw,8rem)] font-semibold leading-[.9] tracking-[-.025em]">
                  PROGRAM<br /><span className="inline-block origin-left scale-x-110 text-[#22d7dc]">GUIDE.</span>
                </h1>
                <p className="mt-9 max-w-2xl text-sm leading-8 text-white/65">S-AIRの電子番組ガイド。番組表はプレーンテキスト形式のEPGデータを読み込み、その内容をそのまま番組情報として表示します。</p>
              </div>
              <div className="border border-[#22d7dc]/35 bg-[#22d7dc]/[.06] p-5">
                <div className="flex items-center justify-between"><span className="font-mono text-[10px] tracking-[.12em] text-[#22d7dc]">GUIDE STATUS</span><CalendarDays size={18} className="text-[#22d7dc]" /></div>
                <strong className="mt-5 block font-display text-2xl tracking-[-.04em]">{loadState === "loading" ? "LOADING EPG" : loadState === "error" ? "EPG ERROR" : programs.length ? "SCHEDULE READY" : "NO PROGRAMS"}</strong>
                <p className="mt-3 text-xs leading-6 text-white/55">{loadState === "loading" ? "番組表データを読み込んでいます。" : loadState === "error" ? "epg.txtを読み込めませんでした。" : `${programs.length} programs / TXT SOURCE`}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-[1520px] lg:grid-cols-12">
          <aside className="hidden border-r border-white/10 px-10 py-12 lg:col-span-3 lg:block">
            <div className="sticky top-[112px]">
              <p className="font-mono text-[9px] tracking-[.14em] text-white/40">S-AIR SYSTEM</p>
              <a href="/s-air" className="mt-5 flex items-center gap-2 border-y border-white/10 py-3 font-mono text-[10px] text-white/65"><ArrowLeft size={13} /> BACK TO S-AIR</a>
              <div className="mt-7 border border-white/10 p-4">
                <Radio className="text-[#22d7dc]" size={22} />
                <p className="mt-5 font-display text-lg font-semibold">Electronic Program Guide</p>
                <p className="mt-2 text-[11px] leading-5 text-white/50">TXTファイルの番組情報を読み込んで表示します。</p>
              </div>
            </div>
          </aside>

          <div className="px-5 py-12 sm:px-8 sm:py-16 lg:col-span-8 lg:col-start-5 lg:px-0">
            <div className="flex flex-wrap items-end justify-between gap-5 border-b border-white/15 pb-5">
              <div>
                <p className="font-mono text-[10px] tracking-[.12em] text-[#22d7dc]">S-AIR / WEEKLY SCHEDULE</p>
                <h2 className="mt-3 font-display text-4xl font-semibold tracking-[-.06em]">週間番組表</h2>
                <p className="mt-2 text-xs text-white/45">{monthFormatter.format(weekStart)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setWeekOffset(value => value - 1)} className="grid h-10 w-10 place-items-center border border-white/20 text-white/70 transition-colors hover:border-[#22d7dc] hover:text-[#22d7dc]" aria-label="前の週"><ArrowLeft size={16} /></button>
                <button type="button" onClick={() => setWeekOffset(0)} className="h-10 border border-white/20 px-4 font-mono text-[10px] tracking-[.08em] text-white/75 transition-colors hover:border-[#22d7dc] hover:text-[#22d7dc]">今週</button>
                <button type="button" onClick={() => setWeekOffset(value => value + 1)} className="grid h-10 w-10 place-items-center border border-white/20 text-white/70 transition-colors hover:border-[#22d7dc] hover:text-[#22d7dc]" aria-label="次の週"><ArrowRight size={16} /></button>
              </div>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-px border border-white/10 bg-white/10 sm:grid-cols-4 lg:grid-cols-7">
              {days.map(day => {
                const key = dateKey(day);
                const isToday = key === todayKey;
                const count = programsByDate.get(key)?.length ?? 0;
                return <div key={key} className={`min-h-[104px] bg-[#0b1422] p-3 ${isToday ? "border-t-2 border-t-[#22d7dc]" : "border-t-2 border-t-transparent"}`}>
                  <span className="font-mono text-[9px] tracking-[.08em] text-white/40">{dayFormatter.format(day).split(" ")[0]}</span>
                  <strong className={`mt-2 block font-display text-2xl tracking-[-.05em] ${isToday ? "text-[#22d7dc]" : "text-white"}`}>{day.getDate()}</strong>
                  <span className="mt-1 block font-mono text-[9px] text-white/40">{count} PROGRAM{count === 1 ? "" : "S"}</span>
                  {isToday && <span className="mt-2 inline-block font-mono text-[8px] tracking-[.1em] text-[#22d7dc]">TODAY</span>}
                </div>;
              })}
            </div>

            <div className="mt-8 space-y-8">
              {loadState === "loading" && <div className="border border-white/10 p-8 text-sm text-white/55">番組表を読み込んでいます...</div>}
              {loadState === "error" && <div className="border border-red-400/30 bg-red-400/[.04] p-6 text-sm leading-7 text-white/65">番組表ファイル <code className="text-[#22d7dc]">/s-air/epg.txt</code> を読み込めませんでした。ファイルの配置と公開状態を確認してください。</div>}
              {loadState === "ready" && days.map(day => {
                const key = dateKey(day);
                const dailyPrograms = programsByDate.get(key) ?? [];
                if (!dailyPrograms.length) return null;
                return <section key={key} className="border border-white/12 bg-[#0b1422]">
                  <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                    <h3 className="font-display text-xl font-semibold tracking-[-.04em]">{dayFormatter.format(day)}</h3>
                    <span className="font-mono text-[9px] tracking-[.1em] text-[#22d7dc]">{dailyPrograms.length} PROGRAMS</span>
                  </div>
                  <div className="divide-y divide-white/10">
                    {dailyPrograms.map((program, index) => <article key={`${program.date}-${program.start}-${index}`} className="grid gap-3 px-5 py-5 sm:grid-cols-[112px_1fr]">
                      <div className="font-mono text-sm tabular-nums text-[#22d7dc]">{program.start}<span className="px-1 text-white/30">—</span>{program.end}</div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-display text-lg font-semibold tracking-[-.03em]">{program.title}</h4>
                          {program.genre && <span className="border border-white/15 px-2 py-1 font-mono text-[8px] tracking-[.08em] text-white/45">{program.genre}</span>}
                        </div>
                        {program.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-white/55">{program.description}</p>}
                      </div>
                    </article>)}
                  </div>
                </section>;
              })}
              {loadState === "ready" && programs.length === 0 && <div className="border border-dashed border-white/20 bg-white/[.02] px-6 py-14 text-center sm:px-10">
                <CalendarDays className="mx-auto text-[#22d7dc]/75" size={34} strokeWidth={1.4} />
                <p className="mt-6 font-mono text-[10px] tracking-[.14em] text-[#22d7dc]">NO SCHEDULE DATA</p>
                <h3 className="mt-3 font-display text-2xl font-semibold tracking-[-.04em]">番組情報はまだ登録されていません</h3>
                <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/55">番組情報を下記のTXT形式で登録すると、この番組表に自動反映されます。</p>
              </div>}
              {loadState === "ready" && programs.length > 0 && days.every(day => !(programsByDate.get(dateKey(day))?.length)) && <div className="border border-dashed border-white/20 p-8 text-center text-sm leading-7 text-white/50">この週の番組情報はありません。前後の週へ移動してください。</div>}
            </div>

            <aside className="mt-12 border border-[#22d7dc]/25 bg-[#22d7dc]/[.04] p-5">
              <div className="flex items-center gap-2"><Clock3 className="text-[#22d7dc]" size={17} /><p className="font-mono text-[10px] tracking-[.1em] text-[#22d7dc]">TXT EPG FORMAT / VERSION 1</p></div>
              <p className="mt-3 text-sm leading-7 text-white/60">番組表は <code className="text-[#22d7dc]">client/public/s-air/epg.txt</code> を読み込みます。1行につき1番組を記述し、保存・公開するとEPGに反映されます。</p>
              <pre className="mt-4 overflow-x-auto border border-white/10 bg-[#050a12] p-4 font-mono text-xs leading-7 text-[#d8e8f5]">{`# S-AIR EPG v1
# DATE|START|END|TITLE|DESCRIPTION|GENRE
2026-12-23|07:00|08:00|番組タイトル|番組の説明|TALK
2026-12-23|08:00|09:30|次の番組|説明文|MUSIC`}</pre>
              <ul className="mt-4 space-y-2 text-xs leading-6 text-white/55">
                <li>・日付：YYYY-MM-DD（例：2026-12-23）</li>
                <li>・時刻：24時間表記 HH:MM</li>
                <li>・項目は半角の |（パイプ）で区切ります。</li>
                <li>・# で始まる行と空行は無視されます。</li>
                <li>・説明とジャンルは省略できます。タイトル内に | は使用できません。</li>
              </ul>
              <a href="/s-air/epg.txt" target="_blank" rel="noreferrer" className="mt-5 inline-flex border-b border-[#22d7dc] pb-1 font-mono text-[10px] tracking-[.08em] text-[#22d7dc]">OPEN EPG TXT FILE ↗</a>
            </aside>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-5 py-7 text-white/45 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-[1520px] justify-between gap-5 font-mono text-[9px] tracking-[.1em]"><span>© {new Date().getFullYear()} SQAHIA DIGITAL / S-AIR</span><a href="/s-air">S-AIR HOME ↗</a></div>
      </footer>
    </div>
  );
}
