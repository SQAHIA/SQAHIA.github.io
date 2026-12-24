import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw, Radio } from "lucide-react";
import { apiFetch, mediaUrl } from "@/lib/api";
import { playbackGain } from "@/lib/loudness";
import { nextSignal } from "@/lib/schedule";

export type PodcastEpisode = {
  id: number; title: string; description: string; episodeNumber: number | null; publishAt: string | null; playCount: number; status: string; showName?: string;
  media?: { stableUrl: string; durationSeconds: number | null; sizeBytes: number; mimeType: string; originalName?: string };
};

export type LiveExtras = { settings?: { timeSignal: boolean; signalMinutes: number; endBehavior: "tone" | "repeat"; failover: boolean; silenceSeconds: number; autoLoudness: boolean }; loudness?: { lufs: number | null; peak: number | null } | null; fallbackUrl?: string | null };

type LiveProps = { extras?: LiveExtras | null; onAir?: boolean; liveStartAt?: string | null; liveStartUnixMs?: number | null; clockOffsetMs?: number; liveLabel?: string };

function formatTime(value: number) {
  if (!Number.isFinite(value)) return "00:00";
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

function parseUtc(value: string) {
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  return Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(normalized) ? normalized : `${normalized}Z`);
}

export default function PodcastPlayer({ episode, compact = false, onAir = false, liveStartAt = null, liveStartUnixMs = null, clockOffsetMs = 0, liveLabel = "ON AIR", extras = null }: { episode: PodcastEpisode; compact?: boolean } & LiveProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const fallbackRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const meterRef = useRef<HTMLCanvasElement>(null);
  const graphRef = useRef<{ context: AudioContext; input: AnalyserNode; gain: GainNode; spectrum: AnalyserNode; left: AnalyserNode; right: AnalyserNode } | null>(null);
  const animationRef = useRef<number | null>(null);
  const toneRef = useRef<OscillatorNode | null>(null);
  const wantRef = useRef(false);
  const badSinceRef = useRef(0);
  const goodSinceRef = useRef(0);
  const retryRef = useRef(0);
  const signalRef = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(episode.media?.durationSeconds || 0);
  const [rate, setRate] = useState(1);
  const [joined, setJoined] = useState(false);
  const [fallback, setFallback] = useState<"" | "ended" | "silence">("");
  const fallbackStateRef = useRef<"" | "ended" | "silence">("");
  const settings = extras?.settings;

  const context = () => graphRef.current?.context;
  const prepareGraph = () => {
    const audio = audioRef.current; if (!audio || graphRef.current || (compact && !onAir)) return;
    const ctx = new AudioContext(); const source = ctx.createMediaElementSource(audio);
    const analyser = (size: number) => { const node = ctx.createAnalyser(); node.fftSize = size; return node; };
    const input = analyser(2048), spectrum = analyser(128), left = analyser(1024), right = analyser(1024);
    const gain = ctx.createGain(), splitter = ctx.createChannelSplitter(2), stereo = ctx.createGain();
    stereo.channelCount = 2; stereo.channelCountMode = "explicit";
    source.connect(input); source.connect(gain); gain.connect(spectrum); spectrum.connect(ctx.destination);
    gain.connect(stereo); stereo.connect(splitter); splitter.connect(left, 0); splitter.connect(right, 1);
    graphRef.current = { context: ctx, input, gain, spectrum, left, right };
    applyGain();
  };
  const applyGain = () => {
    const graph = graphRef.current; if (!graph) return;
    graph.gain.gain.value = fallbackStateRef.current ? 0 : settings?.autoLoudness ? playbackGain(extras?.loudness?.lufs, extras?.loudness?.peak) : 1;
  };
  const rms = (node: AnalyserNode) => { const data = new Float32Array(node.fftSize); node.getFloatTimeDomainData(data); return Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length); };

  const draw = () => {
    const graph = graphRef.current; if (!graph) return;
    const meter = meterRef.current?.getContext("2d");
    if (meter && meterRef.current) {
      const width = meterRef.current.width = 320; meterRef.current.height = 28; meter.font = "10px monospace";
      [["L", graph.left], ["R", graph.right]].forEach(([name, node], row) => {
        const db = 20 * Math.log10(rms(node as AnalyserNode) || 1e-6); const size = Math.max(0, Math.min(1, (db + 60) / 60));
        meter.fillStyle = "#8aa"; meter.fillText(name as string, 0, row * 14 + 10);
        meter.fillStyle = db > -3 ? "#ef4444" : db > -12 ? "#facc15" : "#22d7dc"; meter.fillRect(14, row * 14 + 2, (width - 60) * size, 9);
        meter.fillStyle = "#8aa"; meter.fillText(db < -60 ? "-∞" : `${Math.round(db)}dB`, width - 40, row * 14 + 10);
      });
    }
    const canvas = canvasRef.current; const g = canvas?.getContext("2d");
    if (canvas && g) {
      const values = new Uint8Array(graph.spectrum.frequencyBinCount); graph.spectrum.getByteFrequencyData(values);
      const width = canvas.width = Math.max(240, canvas.clientWidth * 2); const height = canvas.height = 72;
      const bars = 42, gap = 3, barWidth = Math.max(2, (width - gap * (bars - 1)) / bars);
      for (let i = 0; i < bars; i++) { const h = Math.max(2, values[Math.floor(i * values.length / bars)] / 255 * height * 0.92); g.fillStyle = "#22d7dc"; g.fillRect(i * (barWidth + gap), height - h, barWidth, h); }
    }
    animationRef.current = requestAnimationFrame(draw);
  };
  const startDrawing = () => { if (animationRef.current) cancelAnimationFrame(animationRef.current); draw(); };

  const beep = (frequency: number, at: number, length: number) => {
    const ctx = context(); if (!ctx) return;
    const oscillator = ctx.createOscillator(), gain = ctx.createGain(); oscillator.frequency.value = frequency; gain.gain.value = 0.15;
    oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(at); oscillator.stop(at + length);
  };
  const startTone = () => {
    const ctx = context(); if (!ctx || toneRef.current) return;
    const oscillator = ctx.createOscillator(), gain = ctx.createGain(); oscillator.frequency.value = 600; gain.gain.value = 0.1;
    oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(); toneRef.current = oscillator;
  };
  const startFallback = (reason: "ended" | "silence") => {
    if (fallbackStateRef.current) return;
    fallbackStateRef.current = reason; setFallback(reason); applyGain();
    const backup = fallbackRef.current;
    if (backup && extras?.fallbackUrl) { backup.currentTime = 0; backup.play().catch(startTone); } else startTone();
  };
  const stopFallback = () => {
    fallbackStateRef.current = ""; setFallback(""); fallbackRef.current?.pause();
    toneRef.current?.stop(); toneRef.current = null; applyGain();
  };

  const livePosition = () => Math.max(0, (Date.now() + clockOffsetMs - (liveStartUnixMs ?? parseUtc(liveStartAt || ""))) / 1000);
  const target = (audio: HTMLAudioElement) => {
    const position = livePosition();
    return settings?.endBehavior === "repeat" && Number.isFinite(audio.duration) ? position % audio.duration : position;
  };
  const syncToLive = () => {
    const audio = audioRef.current;
    if (onAir && audio && (liveStartUnixMs || liveStartAt) && !(Number.isFinite(audio.duration) && target(audio) >= audio.duration)) audio.currentTime = target(audio);
  };

  // 放送中の監視: 終端、無音、読み込みエラー、時刻のずれ、時報
  const tick = () => {
    const audio = audioRef.current, graph = graphRef.current; if (!audio || !graph || !wantRef.current || !(liveStartUnixMs || liveStartAt)) return;
    const now = Date.now(), serverNow = now + clockOffsetMs;
    if (settings?.timeSignal) {
      const next = nextSignal(serverNow, settings.signalMinutes), left = (next - serverNow) / 1000;
      if (left <= 4 && left > 3 && signalRef.current !== next) {
        signalRef.current = next; const base = graph.context.currentTime + left;
        [3, 2, 1].forEach(n => beep(440, base - n, 0.1)); beep(880, base, 1);
      }
    }
    const length = audio.duration, position = target(audio);
    if (Number.isFinite(length) && position >= length) { audio.pause(); if (fallbackStateRef.current !== "ended") { stopFallback(); startFallback("ended"); } return; }
    const loading = audio.readyState < 3 || Boolean(audio.error);
    if ((!loading || audio.ended) && audio.paused) audio.play().catch(() => undefined);
    if (!loading && !audio.seeking && Math.abs(audio.currentTime - position) > 1) audio.currentTime = position;
    const bad = loading || audio.paused || rms(graph.input) < 0.001;
    if (bad) { goodSinceRef.current = 0; badSinceRef.current ||= now; } else { badSinceRef.current = 0; goodSinceRef.current ||= now; }
    if (settings?.failover !== false && bad && now - badSinceRef.current >= (settings?.silenceSeconds ?? 3) * 1000) startFallback("silence");
    if (!bad && fallbackStateRef.current && now - goodSinceRef.current >= 1000) stopFallback();
    if (audio.error && now - retryRef.current > 10000) { retryRef.current = now; audio.load(); }
  };
  const tickRef = useRef(tick); tickRef.current = tick;
  useEffect(() => { if (!onAir) return; const timer = window.setInterval(() => tickRef.current(), 250); return () => window.clearInterval(timer); }, [onAir]);
  // 放送の番組が切り替わったら、参加中のリスナーは新しい音源へ追従する
  useEffect(() => {
    setCurrent(0); setDuration(episode.media?.durationSeconds || 0); badSinceRef.current = 0; stopFallback();
    if (!onAir) { wantRef.current = false; setPlaying(false); setJoined(false); }
  }, [episode.id, liveStartUnixMs, onAir]);
  useEffect(applyGain, [extras?.loudness?.lufs, settings?.autoLoudness]);
  useEffect(() => () => {
    wantRef.current = false; toneRef.current?.stop();
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    graphRef.current?.context.close().catch(() => undefined);
  }, []);

  const toggle = async () => {
    const audio = audioRef.current; if (!audio) return;
    if (wantRef.current) { wantRef.current = false; setJoined(false); stopFallback(); audio.pause(); return; }
    prepareGraph(); if (context()?.state === "suspended") await context()!.resume();
    wantRef.current = true; badSinceRef.current = 0; setJoined(onAir); startDrawing();
    const backup = fallbackRef.current;
    if (backup && extras?.fallbackUrl) backup.play().then(() => { if (!fallbackStateRef.current) backup.pause(); }).catch(() => undefined);
    apiFetch(`/api/podcast/episodes/${episode.id}/play`, { method: "POST" }).catch(() => undefined);
    if (onAir && Number.isFinite(audio.duration) && target(audio) >= audio.duration) { startFallback("ended"); return; }
    syncToLive(); await audio.play().catch(() => undefined);
  };
  const active = onAir ? joined : playing;
  const seek = (delta: number) => { if (audioRef.current && !onAir) audioRef.current.currentTime = Math.max(0, Math.min(duration || Infinity, audioRef.current.currentTime + delta)); };
  const source = mediaUrl(episode.media?.stableUrl || "");

  return <div className={`podcast-player ${compact ? "podcast-player-compact" : ""}`}>
    <audio ref={audioRef} src={source} crossOrigin="anonymous" preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); if (onAir) startTone(); if (animationRef.current) cancelAnimationFrame(animationRef.current); }} onLoadedMetadata={(event) => { setDuration(event.currentTarget.duration); syncToLive(); if (onAir && wantRef.current) event.currentTarget.play().catch(() => undefined); }} onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)} />
    {onAir && extras?.fallbackUrl && <audio ref={fallbackRef} src={mediaUrl(extras.fallbackUrl)} crossOrigin="anonymous" loop preload="auto" />}
    {!compact && <canvas ref={meterRef} width={320} height={28} aria-label="左右の音量メーター" role="img" style={{ width: "100%", maxWidth: 320 }} />}
    {onAir && !compact && <div className="podcast-live-spectrum"><div className="flex items-center justify-between"><span className="podcast-live-badge"><Radio size={12} /> {liveLabel}</span><span className="font-mono text-[9px] text-white/45">{fallback === "ended" ? "番組終了 / 予備音源" : fallback === "silence" ? "無音を検知 / 予備音源" : joined ? "SYNCED TO LIVE" : "CLICK TO JOIN"}</span></div><canvas ref={canvasRef} aria-label="オンエア音声スペクトログラム" role="img" /></div>}
    <div className="flex items-center gap-3">
      <button type="button" onClick={toggle} className="podcast-control podcast-play" aria-label={active ? "一時停止" : onAir ? "オンエアに参加" : "再生"}>{active ? <Pause size={17} /> : <Play size={17} fill="currentColor" />}</button>
      {!compact && !onAir && <><button type="button" onClick={() => seek(-10)} className="podcast-control" aria-label="10秒戻る"><RotateCcw size={15} /></button><button type="button" onClick={() => seek(10)} className="podcast-control" aria-label="10秒進む"><RotateCw size={15} /></button></>}
      <span className="podcast-time">{formatTime(current)}</span>
      <input aria-label="再生位置" disabled={onAir} type="range" min="0" max={duration || 1} step="0.1" value={Math.min(current, duration || 1)} onChange={(event) => { const value = Number(event.target.value); setCurrent(value); if (audioRef.current && !onAir) audioRef.current.currentTime = value; }} className="podcast-range flex-1" />
      <span className="podcast-time">{formatTime(duration)}</span>
      {!compact && !onAir && <><label className="sr-only" htmlFor={`speed-${episode.id}`}>再生速度</label><select id={`speed-${episode.id}`} value={rate} onChange={(event) => { const value = Number(event.target.value); setRate(value); if (audioRef.current) audioRef.current.playbackRate = value; }} className="podcast-speed"><option value="0.75">0.75x</option><option value="1">1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="2">2x</option></select></>}
    </div>
    {!compact && !onAir && <div className="mt-3 flex items-center gap-2"><span className="font-mono text-[9px] tracking-[0.1em] text-white/45">VOLUME</span><input aria-label="音量" type="range" min="0" max="1" step="0.05" defaultValue="1" onChange={(event) => { if (audioRef.current) audioRef.current.volume = Number(event.target.value); }} className="podcast-range max-w-48" /></div>}
  </div>;
}
