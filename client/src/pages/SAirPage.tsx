/**
 * S-AIR / Listening Room
 * The player is intentionally transparent about its current public test feed.
 */
import { ArrowLeft, ArrowUpRight, Menu, Radio, Signal, X } from "lucide-react";
import { useRef, useState } from "react";

const streamUrl = "https://ice1.somafm.com/groovesalad-128-mp3";
const streamSourceUrl = "https://somafm.com/groovesalad/";

type PlaybackStatus = "NOT CONNECTED" | "READY" | "BUFFERING" | "ON AIR" | "PAUSED" | "ERROR";

const topLinks = [
  ["ABOUT", "/about"],
  ["BUSINESS", "/business"],
  ["PRODUCTS", "/products"],
  ["TECH", "/technology"],
  ["RESEARCH", "/research"],
  ["QA", "/qa-security"],
  ["DOWNLOADS", "/downloads"],
];

export default function SAirPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [status, setStatus] = useState<PlaybackStatus>("NOT CONNECTED");
  const [isActivated, setIsActivated] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  const statusLabel = status === "ON AIR" ? "ON AIR" : status === "BUFFERING" ? "BUFFERING" : status === "ERROR" ? "UNAVAILABLE" : status;

  const connectAndPlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    setIsActivated(true);
    setStatus("BUFFERING");
    audio.src = streamUrl;
    audio.load();
    try {
      await audio.play();
    } catch {
      setStatus("READY");
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f3ec] text-[#121416] selection:bg-[#1748e8] selection:text-white">
      <header className="corporate-header sticky top-0 z-50 border-b border-[#121416]/12 bg-[#f6f3ec]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-[1520px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <a href="/" className="flex items-center gap-3" aria-label="SQAHIA Digitalホームへ">
            <img src="/manus-storage/sqahia-logo-official_8e289d78_b4e73e2c.png" alt="" className="official-logo h-10 w-10 object-contain" />
            <span className="brand-lockup font-display text-[14px] font-bold tracking-[-0.05em]">SQAHIA <span className="font-mono text-[8px] font-medium tracking-[0.18em] text-[#121416]/50">DIGITAL</span></span>
          </a>
          <nav className="hidden items-center gap-4 xl:gap-5 lg:flex" aria-label="グローバルナビゲーション">
            {topLinks.map(([label, href]) => <a key={label} href={href} className="corporate-nav-link">{label}</a>)}
            <a href="/contact" className="corporate-contact-link">CONTACT <ArrowUpRight size={12} /></a>
          </nav>
          <button type="button" onClick={() => setMenuOpen((open) => !open)} className="grid h-10 w-10 place-items-center border border-[#121416]/15 lg:hidden" aria-label={menuOpen ? "メニューを閉じる" : "メニューを開く"} aria-expanded={menuOpen}>
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
        {menuOpen && <nav className="border-t border-[#121416]/12 bg-[#f6f3ec] px-5 pb-6 pt-2 lg:hidden" aria-label="モバイルナビゲーション">{topLinks.map(([label, href], index) => <a key={label} href={href} onClick={() => setMenuOpen(false)} className="flex items-center justify-between border-b border-[#121416]/12 py-3.5 font-mono text-xs"><span><b className="mr-3 text-[#1748e8]">0{index + 1}</b>{label}</span><ArrowUpRight size={15} /></a>)}<a href="/contact" onClick={() => setMenuOpen(false)} className="mt-5 flex items-center justify-between bg-[#1748e8] px-4 py-4 font-mono text-[11px] tracking-[0.1em] text-white">CONTACT <ArrowUpRight size={15} /></a></nav>}
      </header>

      <main>
        <section className="radio-hero relative overflow-hidden border-b border-[#121416]/15">
          <div className="radio-hero-grid absolute inset-0" aria-hidden="true" />
          <div className="radio-signal absolute right-[8%] top-[19%] hidden h-64 w-64 lg:block" aria-hidden="true"><span /><i /><b /></div>
          <div className="relative mx-auto grid max-w-[1520px] gap-9 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-12 lg:px-10 lg:py-28">
            <div className="lg:col-span-3"><p className="section-kicker"><span>07</span> S-AIR</p></div>
            <div className="lg:col-span-8 lg:col-start-5"><p className="font-mono text-[10px] tracking-[0.13em] text-[#121416]/50">SQAHIA DIGITAL / S-AIR / LISTENING ROOM</p><h1 className="mt-5 whitespace-pre-line font-display text-[clamp(3.15rem,7vw,7.8rem)] font-bold leading-[0.86] tracking-[-0.08em]">音を、
            ひらく。</h1><div className="mt-10 grid gap-6 border-t border-[#121416]/18 pt-5 md:grid-cols-[1fr_auto] md:items-end"><p className="max-w-2xl text-[15px] leading-8 text-[#121416]/75">S-AIRは、SQAHIA Digitalのサイトから音声体験へアクセスするためのインターネットラジオページです。ブラウザの再生ボタンから、現在の公開テストフィードを聴くことができます。</p><span className="status-badge status-current">{statusLabel}</span></div></div>
          </div>
          <div className="relative mx-auto max-w-[1520px] border-t border-[#121416]/15 px-5 sm:px-8 lg:px-10"><div className="grid grid-cols-2 divide-x divide-[#121416]/15 sm:grid-cols-4"><RadioStat label="SERVICE" value="S-AIR" /><RadioStat label="MODE" value="PUBLIC TEST FEED" /><RadioStat label="FORMAT" value="MP3 / 128 KBPS" /><RadioStat label="ROUTE" value="/s-air" /></div></div>
        </section>

        <section className="mx-auto grid max-w-[1520px] lg:grid-cols-12">
          <aside className="hidden border-r border-[#121416]/15 px-10 py-12 lg:col-span-3 lg:block"><div className="sticky top-[112px]"><p className="font-mono text-[9px] tracking-[0.14em] text-[#121416]/45">SITE TREE</p><a href="/" className="mt-5 flex items-center gap-2 border-y border-[#121416]/15 py-3 font-mono text-[10px] tracking-[0.08em] transition-colors hover:text-[#1748e8]"><ArrowLeft size={13} />HOME</a><a href="/projects" className="mt-7 block border border-[#121416]/15 p-4 transition-colors hover:border-[#1748e8]"><p className="font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">PROJECT RECORD</p><p className="mt-2 font-display text-lg font-semibold tracking-[-0.04em]">S-AIR</p><p className="mt-2 text-[11px] leading-5 text-[#121416]/60">インターネットラジオの試験接続</p></a></div></aside>
          <div className="px-5 py-14 sm:px-8 sm:py-20 lg:col-span-8 lg:col-start-5 lg:px-0">
            <p className="font-mono text-[10px] tracking-[0.12em] text-[#1748e8]">S-AIR / LISTEN NOW</p>
            <div className="mt-5 grid gap-8 border-t-2 border-[#121416] pt-7 md:grid-cols-[minmax(0,1fr)_230px]">
              <div>
                <div className="radio-player border border-[#121416]/20 bg-[#121416] p-5 text-[#f6f3ec] sm:p-7">
                  <div className="flex items-start justify-between gap-5 border-b border-white/15 pb-5"><div><p className="font-mono text-[10px] tracking-[0.13em] text-[#87a0ff]">{isActivated ? "CONNECTED / S-AIR" : "WAITING FOR USER / S-AIR"}</p><h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.055em] sm:text-4xl">Groove Salad / Public Feed</h2></div><Signal size={23} className={status === "ON AIR" ? "radio-playing-icon text-[#22d7dc]" : "text-white/55"} aria-hidden="true" /></div>
                  <div className="mt-6 grid gap-6 md:grid-cols-[1fr_auto] md:items-end"><div><p className="max-w-xl text-[13px] leading-7 text-white/68">ページを開いただけでは接続しません。下のボタンを押したときだけ、SomaFMの公開ストリームURLを設定して再生を開始します。音声はSomaFMから配信されるもので、S-AIR独自の番組編成ではありません。</p><div className="mt-5 flex items-center gap-2 font-mono text-[10px] tracking-[0.1em] text-white/55"><span className={`radio-status-dot ${status === "ON AIR" ? "radio-status-live" : ""}`} />{statusLabel}</div></div><Radio size={62} strokeWidth={1} className="radio-mark text-[#22d7dc]/75" aria-hidden="true" /></div>
                  {!isActivated && <button type="button" onClick={connectAndPlay} className="mt-7 inline-flex items-center gap-3 border border-[#22d7dc] px-5 py-3 font-mono text-[10px] tracking-[0.1em] text-[#22d7dc] transition-colors hover:bg-[#22d7dc] hover:text-[#121416]">接続して再生 <Signal size={15} /></button>}
                  <audio ref={audioRef} className={`${isActivated ? "mt-7 block" : "hidden"} w-full accent-[#22d7dc]`} controls preload="none" aria-label="S-AIR 公開テストフィード" onLoadStart={() => setStatus("BUFFERING")} onCanPlay={() => setStatus("READY")} onWaiting={() => setStatus("BUFFERING")} onPlaying={() => setStatus("ON AIR")} onPause={() => setStatus("PAUSED")} onError={() => setStatus("ERROR")}>
                    お使いのブラウザは音声再生に対応していません。<a href={streamUrl}>ストリームを開く</a>
                  </audio>
                  <p className="mt-4 text-[11px] leading-6 text-white/48">音声URLは「接続して再生」を押すまで設定されません。接続後はプレイヤーの標準コントロールから音量・停止を操作できます。</p>
                </div>
                <a href={streamSourceUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-3 border-b border-[#1748e8] pb-2 font-mono text-[10px] tracking-[0.1em] text-[#1748e8]">配信元の公式情報を見る <ArrowUpRight size={15} /></a>
              </div>
              <div className="border-l border-[#121416]/18 pl-5"><p className="font-mono text-[9px] tracking-[0.1em] text-[#121416]/45">LISTENING STATUS</p><p className="mt-3 font-display text-xl font-semibold leading-tight tracking-[-0.04em]">公開ストリームを、正直に表示する。</p></div>
            </div>

            <section className="mt-20" aria-labelledby="s-air-brief-title"><div className="flex items-end justify-between border-b border-[#121416]/20 pb-4"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">S-AIR / TRANSPARENCY</p><h2 id="s-air-brief-title" className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">現在の接続について。</h2></div><Radio size={19} className="text-[#121416]/55" aria-hidden="true" /></div><div className="mt-8 grid gap-px border border-[#121416]/15 bg-[#121416]/15 md:grid-cols-3"><InfoCard label="CURRENT FEED" title="SomaFM Groove Salad" body="アンビエント／ダウンテンポ系の公開ストリームを試験接続しています。" /><InfoCard label="OWNERSHIP" title="S-AIR独自配信ではありません" body="現在のページは再生体験の確認用です。SomaFMの配信内容・権利・運営をSQAHIA Digitalが提供するものではありません。" /><InfoCard label="NEXT STEP" title="独自フィードへ差し替え可能" body="S-AIRの配信サーバー、番組編成、権利処理が確定した場合は、公式ストリームURLへ更新します。" /></div></section>

            <aside className="mt-14 border border-[#1748e8]/45 bg-[#1748e8]/[0.04] p-5"><p className="font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">LISTENING NOTE</p><p className="mt-3 text-[13px] leading-7 text-[#121416]/74">公開テストフィードの再生可否は、配信元の稼働状況、ネットワーク、ブラウザの対応に依存します。S-AIR独自の放送開始を告知するものではありません。</p></aside>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#121416]/15 bg-[#121416] px-5 py-7 text-white/60 sm:px-8 lg:px-10"><div className="mx-auto flex max-w-[1520px] flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><div className="flex items-center gap-3 text-white"><img src="/manus-storage/sqahia-logo-official_8e289d78_b4e73e2c.png" alt="" className="official-logo h-9 w-9" /><p className="brand-lockup font-display text-sm font-bold tracking-[-0.05em]">SQAHIA <span className="font-mono text-[8px] font-medium tracking-[0.18em] text-white/55">DIGITAL</span></p></div><p className="mt-3 font-mono text-[9px] tracking-[0.09em]">© {new Date().getFullYear()} SQAHIA DIGITAL</p></div><div className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-[9px] tracking-[0.08em]"><a href="/about">ABOUT</a><a href="/business">BUSINESS</a><a href="/products">PRODUCTS</a><a href="/technology">TECH</a><a href="/research">RESEARCH</a><a href="/s-air">S-AIR</a><a href="/qa-security">QA</a><a href="/downloads">DOWNLOADS</a><a href="/contact">CONTACT</a></div></div></footer>
    </div>
  );
}

function RadioStat({ label, value }: { label: string; value: string }) {
  return <div className="min-h-[77px] px-3 py-4 first:pl-0 sm:px-5"><p className="font-mono text-[8px] tracking-[0.1em] text-[#121416]/42">{label}</p><p className="mt-2 truncate font-mono text-[10px] tracking-[-0.02em] text-[#121416]/70">{value}</p></div>;
}

function InfoCard({ label, title, body }: { label: string; title: string; body: string }) {
  return <article className="bg-[#f6f3ec] p-5 sm:p-6"><span className="font-mono text-[10px] text-[#1748e8]">{label}</span><h3 className="mt-8 font-display text-xl font-semibold leading-tight tracking-[-0.04em]">{title}</h3><p className="mt-4 text-[13px] leading-7 text-[#121416]/70">{body}</p></article>;
}
