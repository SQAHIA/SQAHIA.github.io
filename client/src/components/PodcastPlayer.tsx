import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";

export type PodcastEpisode = {
  id: number; title: string; description: string; episodeNumber: number | null; publishAt: string | null; playCount: number; status: string; showName?: string;
  media?: { stableUrl: string; durationSeconds: number | null; sizeBytes: number; mimeType: string; originalName?: string };
};

function formatTime(value: number) {
  if (!Number.isFinite(value)) return "00:00";
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

export default function PodcastPlayer({ episode, compact = false }: { episode: PodcastEpisode; compact?: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(episode.media?.durationSeconds || 0);
  const [rate, setRate] = useState(1);

  useEffect(() => { setPlaying(false); setCurrent(0); setDuration(episode.media?.durationSeconds || 0); }, [episode.id, episode.media?.durationSeconds]);
  const toggle = async () => { const audio = audioRef.current; if (!audio) return; if (audio.paused) { await audio.play(); fetch(`/api/podcast/episodes/${episode.id}/play`, { method: "POST" }).catch(() => undefined); } else audio.pause(); };
  const seek = (delta: number) => { if (audioRef.current) audioRef.current.currentTime = Math.max(0, Math.min(duration || Infinity, audioRef.current.currentTime + delta)); };
  const source = episode.media?.stableUrl || "";

  return <div className={`podcast-player ${compact ? "podcast-player-compact" : ""}`}>
    <audio ref={audioRef} src={source} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)} onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)} />
    <div className="flex items-center gap-3">
      <button type="button" onClick={toggle} className="podcast-control podcast-play" aria-label={playing ? "一時停止" : "再生"}>{playing ? <Pause size={17} /> : <Play size={17} fill="currentColor" />}</button>
      {!compact && <><button type="button" onClick={() => seek(-10)} className="podcast-control" aria-label="10秒戻る"><RotateCcw size={15} /></button><button type="button" onClick={() => seek(10)} className="podcast-control" aria-label="10秒進む"><RotateCw size={15} /></button></>}
      <span className="podcast-time">{formatTime(current)}</span>
      <input aria-label="再生位置" type="range" min="0" max={duration || 1} step="0.1" value={Math.min(current, duration || 1)} onChange={(event) => { const value = Number(event.target.value); setCurrent(value); if (audioRef.current) audioRef.current.currentTime = value; }} className="podcast-range flex-1" />
      <span className="podcast-time">{formatTime(duration)}</span>
      {!compact && <><label className="sr-only" htmlFor={`speed-${episode.id}`}>再生速度</label><select id={`speed-${episode.id}`} value={rate} onChange={(event) => { const value = Number(event.target.value); setRate(value); if (audioRef.current) audioRef.current.playbackRate = value; }} className="podcast-speed"><option value="0.75">0.75x</option><option value="1">1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="2">2x</option></select></>}
    </div>
    {!compact && <div className="mt-3 flex items-center gap-2"><span className="font-mono text-[9px] tracking-[0.1em] text-white/45">VOLUME</span><input aria-label="音量" type="range" min="0" max="1" step="0.05" defaultValue="1" onChange={(event) => { if (audioRef.current) audioRef.current.volume = Number(event.target.value); }} className="podcast-range max-w-48" /></div>}
  </div>;
}
