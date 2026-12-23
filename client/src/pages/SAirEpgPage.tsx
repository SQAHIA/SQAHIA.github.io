import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Radio } from "lucide-react";
import { useMemo, useState } from "react";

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

export default function SAirEpgPage() {
  const [weekOffset, setWeekOffset] = useState(0);
  const weekStart = useMemo(() => {
    const monday = startOfWeek(new Date());
    monday.setDate(monday.getDate() + weekOffset * 7);
    return monday;
  }, [weekOffset]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)), [weekStart]);
  const todayKey = new Date().toDateString();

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
                <h1 className="font-display text-[clamp(3.5rem,9vw,8rem)] font-semibold leading-[.82] tracking-[-.09em]">PROGRAM<br /><span className="text-[#22d7dc]">GUIDE.</span></h1>
                <p className="mt-9 max-w-2xl text-sm leading-8 text-white/65">S-AIRの番組ガイドです。放送スケジュールを日付ごとに確認できるEPGページとして、番組編成データとの接続に対応する画面を用意しました。</p>
              </div>
              <div className="border border-[#22d7dc]/35 bg-[#22d7dc]/[.06] p-5">
                <div className="flex items-center justify-between"><span className="font-mono text-[10px] tracking-[.12em] text-[#22d7dc]">GUIDE STATUS</span><CalendarDays size={18} className="text-[#22d7dc]" /></div>
                <strong className="mt-5 block font-display text-2xl tracking-[-.04em]">EPG / PREVIEW</strong>
                <p className="mt-3 text-xs leading-6 text-white/55">番組表の表示画面を公開準備中です。現在、時刻表データはまだ登録されていません。</p>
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
                <p className="mt-2 text-[11px] leading-5 text-white/50">番組の放送日時・内容を一覧するための番組ガイド。</p>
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
              {days.map((day) => {
                const isToday = day.toDateString() === todayKey;
                return <div key={day.toISOString()} className={`min-h-[104px] bg-[#0b1422] p-3 ${isToday ? "border-t-2 border-t-[#22d7dc]" : "border-t-2 border-t-transparent"}`}>
                  <span className="font-mono text-[9px] tracking-[.08em] text-white/40">{dayFormatter.format(day).split(" ")[0]}</span>
                  <strong className={`mt-2 block font-display text-2xl tracking-[-.05em] ${isToday ? "text-[#22d7dc]" : "text-white"}`}>{day.getDate()}</strong>
                  <span className="mt-1 block font-mono text-[9px] text-white/40">{dayFormatter.format(day).split(" ")[1]?.replace(/[()]/g, "")}</span>
                  {isToday && <span className="mt-2 inline-block font-mono text-[8px] tracking-[.1em] text-[#22d7dc]">TODAY</span>}
                </div>;
              })}
            </div>

            <div className="mt-8 border border-dashed border-white/20 bg-white/[.02] px-6 py-14 text-center sm:px-10">
              <CalendarDays className="mx-auto text-[#22d7dc]/75" size={34} strokeWidth={1.4} />
              <p className="mt-6 font-mono text-[10px] tracking-[.14em] text-[#22d7dc]">NO SCHEDULE DATA</p>
              <h3 className="mt-3 font-display text-2xl font-semibold tracking-[-.04em]">番組情報はまだ登録されていません</h3>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/55">このページのデザインと週間表示は実装済みです。現在のPodcast CMSには放送日時を管理する番組編成機能がないため、実際の番組・放送時刻はまだ表示していません。</p>
              <div className="mx-auto mt-8 flex max-w-md items-center justify-center gap-3 border-y border-white/10 py-4 text-left">
                <Clock3 className="shrink-0 text-[#22d7dc]" size={18} />
                <p className="text-[11px] leading-5 text-white/50">次の開発段階で、CMSの番組編成データとこのEPGを接続します。架空の番組時刻は表示しません。</p>
              </div>
              <a href="/s-air" className="mt-8 inline-flex items-center gap-2 border-b border-[#22d7dc] pb-2 font-mono text-[10px] tracking-[.1em] text-[#22d7dc]">S-AIRへ戻る <ArrowRight size={13} /></a>
            </div>

            <aside className="mt-12 border border-[#22d7dc]/25 bg-[#22d7dc]/[.04] p-5">
              <p className="font-mono text-[9px] tracking-[.1em] text-[#22d7dc]">EPG DEVELOPMENT STATUS</p>
              <p className="mt-3 text-sm leading-7 text-white/60">フロントエンドの週間番組表ページを追加しました。番組データの保存、CMSでの編成編集、NOW / NEXT連動は未実装です。</p>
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
