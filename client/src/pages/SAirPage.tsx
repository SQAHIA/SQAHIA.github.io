import { ArrowLeft, ArrowUpRight, BrainCircuit, Menu, Radio, Signal, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import PodcastPlayer, { type LiveExtras, type PodcastEpisode } from "@/components/PodcastPlayer";
import { apiFetch } from "@/lib/api";

const topLinks = [["S-AIR EPG", "/s-air/epg"], ["ABOUT", "/about"], ["BUSINESS", "/business"], ["PRODUCTS", "/products"], ["TECH", "/technology"], ["RESEARCH", "/research"], ["QA", "/qa-security"], ["DOWNLOADS", "/downloads"]];
type Broadcast = LiveExtras & { status: "off_air" | "on_air"; episodeId: number | null; startedAt: string | null; startedAtUnixMs: number | null; serverUnixMs: number; listeners: number; episode: PodcastEpisode | null };

function clientId() {
  const key = "sqahia-podcast-client";
  const current = localStorage.getItem(key);
  if (current) return current;
  const value = `${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`}`.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 72).padEnd(12, "0");
  localStorage.setItem(key, value);
  return value;
}

export default function SAirPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [broadcast, setBroadcast] = useState<Broadcast | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const stableBroadcastRef = useRef<Broadcast | null>(null);
  const offAirPollsRef = useRef(0);
  useEffect(() => {
    let active = true;
    let refreshing = false;
    const id = clientId();

    // Only the broadcast GET response may update the on-air state.
    // Presence heartbeats update listener counts on the server, but their
    // response must not overwrite a newer broadcast snapshot.
    const refresh = async () => {
      if (!active || refreshing) return;
      refreshing = true;
      const sent = Date.now();
      try {
        const response = await apiFetch("/api/podcast/broadcast", { cache: "no-store" });
        if (!response.ok) return;
        const value = await response.json() as Broadcast;
        if (!active) return;

        // Ignore one isolated off-air snapshot while a broadcast is active.
        // A transient/stale API read must not make the player disappear;
        // two consecutive off-air snapshots are required to stop the UI.
        if (value.status === "off_air" && stableBroadcastRef.current?.status === "on_air") {
          offAirPollsRef.current += 1;
          if (offAirPollsRef.current < 2) return;
        } else if (value.status === "on_air") {
          offAirPollsRef.current = 0;
        }

        stableBroadcastRef.current = value;
        setBroadcast(value);
        if (Number.isFinite(value.serverUnixMs)) {
          setClockOffsetMs(value.serverUnixMs - Math.round((sent + Date.now()) / 2));
        }
      } catch {
        // Keep the last known broadcast state during transient network errors.
      } finally {
        refreshing = false;
      }
    };

    const presence = async () => {
      if (!active) return;
      try {
        await apiFetch("/api/podcast/presence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId: id }),
        });
      } catch {
        // Presence is best-effort and must not change playback state.
      }
    };

    void refresh();
    void presence();
    const timer = window.setInterval(() => void refresh(), 4000);
    const heartbeat = window.setInterval(() => void presence(), 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.clearInterval(heartbeat);
    };
  }, []);
  const live = broadcast?.status === "on_air" ? broadcast.episode : null;
  return <div className="min-h-screen bg-[#070d18] text-white selection:bg-[#22d7dc] selection:text-[#07101c]">
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#070d18]/92 backdrop-blur-md"><div className="mx-auto flex h-[72px] max-w-[1520px] items-center justify-between px-5 sm:px-8 lg:px-10"><a href="/" className="flex items-center gap-3" aria-label="SQAHIA Digitalホームへ"><img src="/manus-storage/sqahia-logo-official_8e289d78.png" alt="SQAHIA Digital" className="official-logo h-10 w-10 object-contain" /><span className="font-display text-sm font-bold tracking-[-.05em]">SQAHIA <span className="font-mono text-[8px] font-normal tracking-[.18em] text-white/50">DIGITAL</span></span></a><nav className="hidden items-center gap-5 font-mono text-[10px] tracking-[.1em] lg:flex">{topLinks.map(([label, href]) => <a key={label} href={href} className="text-white/65 transition-colors hover:text-[#22d7dc]">{label}</a>)}<a href="/contact" className="bg-[#1748e8] px-4 py-3 text-white">CONTACT <ArrowUpRight className="ml-1 inline" size={12} /></a></nav><button type="button" onClick={() => setMenuOpen(!menuOpen)} className="grid h-10 w-10 place-items-center border border-white/20 lg:hidden" aria-label={menuOpen ? "メニューを閉じる" : "メニューを開く"} aria-expanded={menuOpen}>{menuOpen ? <X size={19} /> : <Menu size={19} />}</button></div>{menuOpen && <nav className="border-t border-white/10 bg-[#070d18] px-5 pb-6 pt-2 lg:hidden">{topLinks.map(([label, href]) => <a key={label} href={href} onClick={() => setMenuOpen(false)} className="flex justify-between border-b border-white/10 py-4 font-mono text-xs">{label}<ArrowUpRight size={15} /></a>)}</nav>}</header>
    <main>
      <section className="relative overflow-hidden border-b border-white/10"><div className="absolute inset-0 opacity-30" style={{ backgroundImage: "linear-gradient(rgba(34,215,220,.12) 1px, transparent 1px),linear-gradient(90deg,rgba(34,215,220,.12) 1px, transparent 1px)", backgroundSize: "72px 72px" }} /><div className="relative mx-auto max-w-[1520px] px-5 py-20 sm:px-8 lg:px-10 lg:py-28"><p className="font-mono text-[10px] tracking-[.16em] text-[#22d7dc]">07 / S-AIR / AI BROADCAST NETWORK</p><div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px] lg:items-end"><div><h1 className="max-w-5xl font-display text-[clamp(3.5rem,9vw,9rem)] font-semibold leading-[.82] tracking-[-.09em]">AIが、<br /><span className="text-[#22d7dc]">音を編成する。</span></h1><p className="mt-10 max-w-2xl text-sm leading-8 text-white/65">S-AIRは、AIを中心に番組・音声・放送進行を設計するSQAHIA Digitalのインターネットラジオ構想です。現在はPodcast CMSのオンエア機能を放送コアとして運用しています。</p></div><div className="border border-[#22d7dc]/35 bg-[#22d7dc]/[.06] p-5"><div className="flex items-center justify-between"><span className="font-mono text-[10px] tracking-[.12em] text-[#22d7dc]">BROADCAST STATUS</span><Radio size={18} className={live ? "text-[#22d7dc]" : "text-white/40"} /></div><strong className="mt-5 block font-display text-3xl tracking-[-.05em]">{live ? "S-AIR放送中！" : "S-AIR待機中"}</strong><p className="mt-3 text-xs leading-6 text-white/55">{live ? `${broadcast?.listeners ?? 0} listeners / 現在のAI音声番組` : "CMSからオンエアを開始すると、ここに放送状態が表示されます。"}</p></div></div></div></section>
      <section className="mx-auto grid max-w-[1520px] lg:grid-cols-12"><aside className="hidden border-r border-white/10 px-10 py-12 lg:col-span-3 lg:block"><div className="sticky top-[112px]"><p className="font-mono text-[9px] tracking-[.14em] text-white/40">S-AIR SYSTEM</p><a href="/" className="mt-5 flex items-center gap-2 border-y border-white/10 py-3 font-mono text-[10px] text-white/65"><ArrowLeft size={13} /> HOME</a><div className="mt-7 border border-white/10 p-4"><BrainCircuit className="text-[#22d7dc]" size={22} /><p className="mt-5 font-display text-lg font-semibold">AI Broadcast Core</p><p className="mt-2 text-[11px] leading-5 text-white/50">編成・音声・放送状態を一つの運用面で接続。</p></div></div></aside><div className="px-5 py-14 sm:px-8 sm:py-20 lg:col-span-8 lg:col-start-5 lg:px-0"><div className="flex items-end justify-between border-b border-white/15 pb-5"><div><p className="font-mono text-[10px] tracking-[.12em] text-[#22d7dc]">S-AIR / LISTEN NOW</p><h2 className="mt-3 font-display text-4xl font-semibold tracking-[-.06em]">現在の放送</h2></div><span className="font-mono text-[10px] text-white/45">{broadcast?.listeners ?? 0} <Users className="ml-1 inline" size={13} /></span></div>{live ? <div className="mt-8 grid gap-7 border border-white/12 bg-[#101b2b] p-5 sm:p-8"><div className="flex items-start justify-between gap-4"><div><span className="inline-flex items-center gap-2 font-mono text-[10px] text-[#22d7dc]"><Signal size={13} /> ON AIR / AI PROGRAM</span><h3 className="mt-4 font-display text-3xl font-semibold tracking-[-.05em]">{live.title}</h3><p className="mt-3 max-w-2xl text-sm leading-7 text-white/60">{live.description}</p></div><Radio className="text-[#22d7dc]" size={25} /></div><PodcastPlayer episode={live} onAir liveStartAt={broadcast?.startedAt} liveStartUnixMs={broadcast?.startedAtUnixMs} clockOffsetMs={clockOffsetMs} liveLabel="S-AIR / AI ON AIR" extras={broadcast} /></div> : <div className="mt-8 border border-dashed border-white/20 p-8"><Radio className="text-white/35" size={32} /><h3 className="mt-6 font-display text-2xl font-semibold">放送を待機しています</h3><p className="mt-3 max-w-xl text-sm leading-7 text-white/55">管理者がPodcast CMSから公開済みエピソードをオンエア開始すると、ここで全視聴者へ同じ音源を同期再生できます。</p><a href="/podcast" className="mt-6 inline-flex border-b border-[#22d7dc] pb-2 font-mono text-[10px] tracking-[.1em] text-[#22d7dc]">公開Podcastを見る <ArrowUpRight className="ml-2 inline" size={14} /></a></div>}
      <section className="mt-20" aria-labelledby="s-air-system-title"><div className="border-b border-white/15 pb-5"><p className="font-mono text-[10px] tracking-[.12em] text-[#22d7dc]">S-AIR / AI MEDIA SYSTEM</p><h2 id="s-air-system-title" className="mt-3 font-display text-3xl font-semibold tracking-[-.05em]">AI中心の放送基盤</h2></div><div className="mt-8 grid gap-px border border-white/10 bg-white/10 md:grid-cols-3"><InfoCard label="01 / CURATION" title="番組を編成する" body="番組情報と公開状態をCMSで管理し、放送するエピソードを選択します。" /><InfoCard label="02 / SYNC" title="同じ時刻へ同期する" body="Unix時間とサーバー時計差を使い、参加者の再生位置を補正します。" /><InfoCard label="03 / SPECTRUM" title="音を可視化する" body="Web Audio APIのスペクトログラムで、オンエア音声の動きを表示します。" /></div></section>
      <aside className="mt-14 border border-[#22d7dc]/30 bg-[#22d7dc]/[.05] p-5"><p className="font-mono text-[9px] tracking-[.1em] text-[#22d7dc]">OPERATION NOTE</p><p className="mt-3 text-sm leading-7 text-white/65">現在のS-AIRは、AIを中心とした放送体験とPodcast CMSの同期配信を接続する開発中の基盤です。AI音声の自動生成・完全自動編成・24時間ライブリレーは、別途実装・検証が必要です。</p></aside></div></section>
    </main><footer className="border-t border-white/10 px-5 py-7 text-white/45 sm:px-8 lg:px-10"><div className="mx-auto flex max-w-[1520px] justify-between gap-5 font-mono text-[9px] tracking-[.1em]"><span>© {new Date().getFullYear()} SQAHIA DIGITAL / S-AIR</span><a href="/">OFFICIAL SITE ↗</a></div></footer>
  </div>;
}
function InfoCard({ label, title, body }: { label: string; title: string; body: string }) { return <article className="bg-[#0b1422] p-5 sm:p-6"><span className="font-mono text-[10px] text-[#22d7dc]">{label}</span><h3 className="mt-7 font-display text-xl font-semibold leading-tight tracking-[-.04em]">{title}</h3><p className="mt-4 text-[13px] leading-7 text-white/55">{body}</p></article>; }
