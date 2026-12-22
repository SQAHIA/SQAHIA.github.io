import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw, Radio } from "lucide-react";
import { apiFetch, mediaUrl } from "@/lib/api";

export type PodcastEpisode = {
  id: number; title: string; description: string; episodeNumber: number | null; publishAt: string | null; playCount: number; status: string; showName?: string;
  media?: { stableUrl: string; durationSeconds: number | null; sizeBytes: number; mimeType: string; originalName?: string };
};

type LiveProps = { onAir?: boolean; liveStartAt?: string | null; liveStartUnixMs?: number | null; clockOffsetMs?: number; liveLabel?: string };

function formatTime(value: number) {
  if (!Number.isFinite(value)) return "00:00";
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

function parseUtc(value: string) {
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  return Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(normalized) ? normalized : `${normalized}Z`);
}

export default function PodcastPlayer({ episode, compact = false, onAir = false, liveStartAt = null, liveStartUnixMs = null, clockOffsetMs = 0, liveLabel = "ON AIR" }: { episode: PodcastEpisode; compact?: boolean } & LiveProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const animationRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(episode.media?.durationSeconds || 0);
  const [rate, setRate] = useState(1);
  const [joined, setJoined] = useState(false);

  useEffect(() => { setPlaying(false); setCurrent(0); setDuration(episode.media?.durationSeconds || 0); setJoined(false); }, [episode.id, episode.media?.durationSeconds]);

  useEffect(() => {
    if (!onAir || !playing || !liveStartAt || !audioRef.current) return;
    const interval = window.setInterval(() => {
      const startMs = liveStartUnixMs ?? parseUtc(liveStartAt);
      const target = Math.max(0, (Date.now() + clockOffsetMs - startMs) / 1000);
      const audio = audioRef.current;
      if (audio && Math.abs(audio.currentTime - target) > 1.5) audio.currentTime = target;
    }, 2000);
    return () => window.clearInterval(interval);
  }, [onAir, playing, liveStartAt, liveStartUnixMs, clockOffsetMs]);

  useEffect(() => () => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    audioContextRef.current?.close().catch(() => undefined);
  }, []);

  const drawSpectrum = () => {
    const canvas = canvasRef.current; const analyser = analyserRef.current;
    if (!canvas || !analyser) return;
    const context = canvas.getContext("2d"); if (!context) return;
    const values = new Uint8Array(analyser.frequencyBinCount); analyser.getByteFrequencyData(values);
    const width = canvas.width = Math.max(240, canvas.clientWidth * 2); const height = canvas.height = 72;
    context.clearRect(0, 0, width, height);
    const bars = 42; const gap = 3; const barWidth = Math.max(2, (width - gap * (bars - 1)) / bars);
    for (let i = 0; i < bars; i++) {
      const value = values[Math.floor(i * values.length / bars)] / 255; const barHeight = Math.max(2, value * height * 0.92);
      const gradient = context.createLinearGradient(0, height, 0, height - barHeight); gradient.addColorStop(0, "#1748e8"); gradient.addColorStop(1, "#22d7dc");
      context.fillStyle = gradient; context.fillRect(i * (barWidth + gap), height - barHeight, barWidth, barHeight);
    }
    animationRef.current = requestAnimationFrame(drawSpectrum);
  };

  const prepareSpectrum = () => {
    const audio = audioRef.current; if (!audio || !onAir || analyserRef.current) return;
    const context = audioContextRef.current || new AudioContext(); audioContextRef.current = context;
    const source = sourceRef.current || context.createMediaElementSource(audio); sourceRef.current = source;
    const analyser = context.createAnalyser(); analyser.fftSize = 128; source.connect(analyser); analyser.connect(context.destination); analyserRef.current = analyser;
  };

  const syncToLive = () => {
    if (onAir && (liveStartUnixMs || liveStartAt) && audioRef.current) {
      const startMs = liveStartUnixMs ?? parseUtc(liveStartAt!);
      audioRef.current.currentTime = Math.max(0, (Date.now() + clockOffsetMs - startMs) / 1000);
    }
  };

  const toggle = async () => {
    const audio = audioRef.current; if (!audio) return;
    if (audio.paused) {
      prepareSpectrum();
      if (audioContextRef.current?.state === "suspended") await audioContextRef.current.resume();
      syncToLive(); setJoined(onAir); await audio.play();
      apiFetch(`/api/podcast/episodes/${episode.id}/play`, { method: "POST" }).catch(() => undefined);
      if (onAir) drawSpectrum();
    } else audio.pause();
  };
  const seek = (delta: number) => { if (audioRef.current && !onAir) audioRef.current.currentTime = Math.max(0, Math.min(duration || Infinity, audioRef.current.currentTime + delta)); };
  const source = mediaUrl(episode.media?.stableUrl || "");

  return <div className={`podcast-player ${compact ? "podcast-player-compact" : ""}`}>
    <audio ref={audioRef} src={source} crossOrigin="anonymous" preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); if (animationRef.current) cancelAnimationFrame(animationRef.current); }} onLoadedMetadata={(event) => { setDuration(event.currentTarget.duration); syncToLive(); }} onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)} />
    {onAir && !compact && <div className="podcast-live-spectrum"><div className="flex items-center justify-between"><span className="podcast-live-badge"><Radio size={12} /> {liveLabel}</span><span className="font-mono text-[9px] text-white/45">{joined ? "SYNCED TO LIVE" : "CLICK TO JOIN"}</span></div><canvas ref={canvasRef} aria-label="オンエア音声スペクトログラム" role="img" /></div>}
    <div className="flex items-center gap-3">
      <button type="button" onClick={toggle} className="podcast-control podcast-play" aria-label={playing ? "一時停止" : onAir ? "オンエアに参加" : "再生"}>{playing ? <Pause size={17} /> : <Play size={17} fill="currentColor" />}</button>
      {!compact && !onAir && <><button type="button" onClick={() => seek(-10)} className="podcast-control" aria-label="10秒戻る"><RotateCcw size={15} /></button><button type="button" onClick={() => seek(10)} className="podcast-control" aria-label="10秒進む"><RotateCw size={15} /></button></>}
      <span className="podcast-time">{formatTime(current)}</span>
      <input aria-label="再生位置" disabled={onAir} type="range" min="0" max={duration || 1} step="0.1" value={Math.min(current, duration || 1)} onChange={(event) => { const value = Number(event.target.value); setCurrent(value); if (audioRef.current && !onAir) audioRef.current.currentTime = value; }} className="podcast-range flex-1" />
      <span className="podcast-time">{formatTime(duration)}</span>
      {!compact && !onAir && <><label className="sr-only" htmlFor={`speed-${episode.id}`}>再生速度</label><select id={`speed-${episode.id}`} value={rate} onChange={(event) => { const value = Number(event.target.value); setRate(value); if (audioRef.current) audioRef.current.playbackRate = value; }} className="podcast-speed"><option value="0.75">0.75x</option><option value="1">1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="2">2x</option></select></>}
    </div>
    {!compact && !onAir && <div className="mt-3 flex items-center gap-2"><span className="font-mono text-[9px] tracking-[0.1em] text-white/45">VOLUME</span><input aria-label="音量" type="range" min="0" max="1" step="0.05" defaultValue="1" onChange={(event) => { if (audioRef.current) audioRef.current.volume = Number(event.target.value); }} className="podcast-range max-w-48" /></div>}
  </div>;
}
