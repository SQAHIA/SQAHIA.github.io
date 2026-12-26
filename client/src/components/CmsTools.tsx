import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, mediaUrl } from "@/lib/api";
import { formatSeconds, nextSignal, parseEpg, slotDifference } from "@/lib/schedule";

export type LibraryItem = { id: number; originalName: string; stableUrl: string; storageKey: string; sizeBytes: number; mimeType: string; durationSeconds: number | null; lufs: number | null; peak: number | null; uses: number };
type Settings = { timeSignal: boolean; signalMinutes: number; endBehavior: "tone" | "repeat"; failover: boolean; silenceSeconds: number; fallbackMediaId: number | null; autoLoudness: boolean };

export async function api(path: string, options: RequestInit = {}) {
  const response = await apiFetch(path, { cache: "no-store", ...options, headers: { "Content-Type": "application/json" } });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(value.error || `通信に失敗しました（${response.status}）`);
  return value;
}
export function measureDuration(url: string) {
  return new Promise<number | null>(resolve => {
    const audio = new Audio(); audio.preload = "metadata"; audio.crossOrigin = "anonymous";
    const done = (value: number | null) => { window.clearTimeout(timer); audio.removeAttribute("src"); resolve(value); };
    const timer = window.setTimeout(() => done(null), 20000);
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? audio.duration : null);
    audio.onerror = () => done(null); audio.src = url;
  });
}
export function loudnessWarnings(lufs: number | null, peak: number) {
  const list: string[] = [];
  if (lufs === null) list.push("ほぼ無音です");
  else if (lufs < -23) list.push(`音が小さすぎます（${lufs.toFixed(1)} LUFS）`);
  else if (lufs > -11) list.push(`音が大きすぎます（${lufs.toFixed(1)} LUFS）`);
  if (peak >= 0.99) list.push("音割れの可能性があります");
  return list;
}

export function MediaLibrary({ version, onSelect }: { version: number; onSelect: (item: LibraryItem) => void }) {
  const [items, setItems] = useState<LibraryItem[]>([]); const [note, setNote] = useState("");
  const load = useCallback(() => api("/api/podcast/media").then(setItems).catch(e => setNote(e.message)), []);
  useEffect(() => { load(); }, [load, version]);
  const measure = async (item: LibraryItem) => {
    setNote("長さを測定中…"); const durationSeconds = await measureDuration(mediaUrl(item.stableUrl));
    if (!durationSeconds) return setNote("長さを測定できませんでした");
    await api(`/api/podcast/media/${item.id}/info`, { method: "PUT", body: JSON.stringify({ durationSeconds }) }); setNote(""); load();
  };
  const remove = async (item: LibraryItem) => {
    if (!window.confirm(`「${item.originalName}」を保存先から完全に削除します。元に戻せません。`)) return;
    try { await api(`/api/podcast/media/${item.id}`, { method: "DELETE" }); setNote("削除しました"); load(); } catch (e) { setNote((e as Error).message); }
  };
  return <section className="cms-panel mt-8"><div className="cms-panel-heading"><div><span>AUDIO LIBRARY</span><h2>保存した音声</h2></div><button type="button" className="cms-text-link" onClick={load}>更新</button></div>
    {note && <p>{note}</p>}
    <div className="cms-list">{items.map(item => <div className="cms-list-row" key={item.id}><div><strong>{item.originalName}</strong><small>{(item.sizeBytes / 1e6).toFixed(1)}MB / {item.durationSeconds ? formatSeconds(item.durationSeconds) : "長さ未測定"} / {item.lufs === null ? "音量未測定" : `${item.lufs.toFixed(1)} LUFS`} / 使用 {item.uses}件</small></div>
      <div className="flex flex-wrap gap-2"><audio controls preload="none" crossOrigin="anonymous" src={mediaUrl(item.stableUrl)} />{!item.durationSeconds && <button type="button" className="cms-secondary" onClick={() => measure(item)}>長さを測定</button>}<button type="button" className="cms-secondary" onClick={() => onSelect(item)}>エピソードに使う</button><button type="button" className="cms-secondary" onClick={() => remove(item)}>削除</button></div></div>)}</div></section>;
}

export function BroadcastSettings({ version }: { version: number }) {
  const [value, setValue] = useState<Settings | null>(null); const [items, setItems] = useState<LibraryItem[]>([]); const [note, setNote] = useState("");
  useEffect(() => { api("/api/podcast/settings").then(setValue).catch(e => setNote(e.message)); api("/api/podcast/media").then(setItems).catch(() => undefined); }, [version]);
  if (!value) return null;
  const save = (change: Partial<Settings>) => api("/api/podcast/settings", { method: "PUT", body: JSON.stringify(change) }).then(v => { setValue(v); setNote("保存しました"); }).catch(e => setNote(e.message));
  const preview = () => {
    const context = new AudioContext();
    [[440, 0, 0.1], [440, 1, 0.1], [440, 2, 0.1], [880, 3, 1]].forEach(([f, at, length]) => { const o = context.createOscillator(), g = context.createGain(); o.frequency.value = f; g.gain.value = 0.15; o.connect(g); g.connect(context.destination); o.start(context.currentTime + at); o.stop(context.currentTime + at + length); });
    window.setTimeout(() => context.close(), 4500);
  };
  return <section className="cms-panel mt-8"><div className="cms-panel-heading"><div><span>ON AIR SAFETY</span><h2>時報・自動切り替え</h2></div></div><div className="cms-form">
    <label><input type="checkbox" checked={value.timeSignal} onChange={e => save({ timeSignal: e.target.checked })} /> 自動時報を流す</label>
    <label>時報の間隔<select value={value.signalMinutes} onChange={e => save({ signalMinutes: Number(e.target.value) })}><option value={60}>毎正時</option><option value={30}>30分ごと</option></select></label>
    <button type="button" className="cms-secondary" onClick={preview}>時報を試聴</button>
    <label>音源が終わったら<select value={value.endBehavior} onChange={e => save({ endBehavior: e.target.value as Settings["endBehavior"] })}><option value="tone">予備音源に切り替える</option><option value="repeat">最初から繰り返す</option></select></label>
    <label><input type="checkbox" checked={value.failover} onChange={e => save({ failover: e.target.checked })} /> 無音・読み込みエラーで予備音源に切り替える</label>
    <label>切り替えまでの秒数<input type="number" min={2} max={30} value={value.silenceSeconds} onChange={e => save({ silenceSeconds: Number(e.target.value) })} /></label>
    <label>予備音源<select value={value.fallbackMediaId ?? ""} onChange={e => save({ fallbackMediaId: Number(e.target.value) || null })}><option value="">600Hzトーン</option>{items.map(i => <option key={i.id} value={i.id}>{i.originalName}</option>)}</select></label>
    <label><input type="checkbox" checked={value.autoLoudness} onChange={e => save({ autoLoudness: e.target.checked })} /> 放送時の音量を -16 LUFS に揃える</label>
    {note && <p>{note}</p>}</div></section>;
}

export function ScheduleCheck({ episodes, broadcast }: { episodes: { id: number; title: string; media?: { durationSeconds: number | null } }[]; broadcast: { status: string; episodeId: number | null; startedAtUnixMs: number | null; settings?: { signalMinutes: number } } | null }) {
  const [text, setText] = useState(""); const [now, setNow] = useState(Date.now());
  const load = useCallback(() => api("/api/podcast/epg").then(v => setText(v.content || "")).catch(() => undefined), []);
  useEffect(() => { load(); const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, [load]);
  const today = new Date().toLocaleDateString("sv-SE");
  const live = broadcast?.status === "on_air" ? episodes.find(e => e.id === broadcast.episodeId) : null;
  let remaining: number | null = null;
  if (live?.media?.durationSeconds && broadcast?.startedAtUnixMs) remaining = (nextSignal(now, broadcast.settings?.signalMinutes || 60) - broadcast.startedAtUnixMs) / 1000 - live.media.durationSeconds;
  const color = (d: number) => (d < 0 ? "#ef4444" : d > 30 ? "#facc15" : "#22c55e");
  const label = (d: number) => (d < 0 ? `${formatSeconds(d)} はみ出し` : `${formatSeconds(d)} 余り`);
  return <section className="cms-panel mt-8"><div className="cms-panel-heading"><div><span>TIMETABLE CHECK</span><h2>尺の過不足</h2></div><button type="button" className="cms-text-link" onClick={load}>番組表を再読込</button></div>
    {remaining !== null && <p style={{ color: color(remaining) }}>放送中の音源は、次の時報に対して {label(remaining)}</p>}
    <p>番組表のタイトルと、エピソードのタイトルが同じものを照合します。</p>
    <div className="cms-list">{parseEpg(text).filter(s => s.date >= today).slice(0, 50).map((slot, i) => { const duration = episodes.find(e => e.title === slot.title)?.media?.durationSeconds; const diff = duration ? slotDifference(slot, duration) : null;
      return <div className="cms-list-row" key={i}><div><strong>{slot.date} {slot.start}–{slot.end} {slot.title}</strong><small style={diff === null ? undefined : { color: color(diff) }}>{diff === null ? "音源の長さが分かりません" : label(diff)}</small></div></div>; })}</div></section>;
}

type Track = { name: string; buffer: AudioBuffer; volume: number; pan: number };
function toWav(audio: AudioBuffer) {
  const bytes = new DataView(new ArrayBuffer(44 + audio.length * 4)); const text = (at: number, v: string) => v.split("").forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); bytes.setUint32(4, 36 + audio.length * 4, true); text(8, "WAVE"); text(12, "fmt "); bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 2, true);
  bytes.setUint32(24, audio.sampleRate, true); bytes.setUint32(28, audio.sampleRate * 4, true); bytes.setUint16(32, 4, true); bytes.setUint16(34, 16, true); text(36, "data"); bytes.setUint32(40, audio.length * 4, true);
  const channels = [audio.getChannelData(0), audio.getChannelData(1)];
  for (let i = 0; i < audio.length; i++) for (let c = 0; c < 2; c++) bytes.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, channels[c][i])) * 32767, true);
  return bytes.buffer;
}
// 事前収録用の2トラックミキサー（生放送の音声は変えない）
export function Mixer({ onExport }: { onExport: (file: File) => void }) {
  const [tracks, setTracks] = useState<(Track | null)[]>([null, null]); const [note, setNote] = useState("");
  const [master, setMaster] = useState(1); const [muted, setMuted] = useState([false, false]); const masterRef = useRef<GainNode | null>(null);
  const contextRef = useRef<AudioContext | null>(null); const nodes = useRef<{ gain: GainNode; pan: StereoPannerNode }[]>([]); const meter = useRef<HTMLCanvasElement>(null); const frame = useRef(0);
  const connect = (ctx: BaseAudioContext, track: Track, out: AudioNode) => {
    const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
    source.buffer = track.buffer; gain.gain.value = muted[tracks.indexOf(track)] ? 0 : track.volume; pan.pan.value = track.pan; source.connect(gain); gain.connect(pan); pan.connect(out); source.start(); return { gain, pan };
  };
  const stop = () => { cancelAnimationFrame(frame.current); contextRef.current?.close(); contextRef.current = null; };
  useEffect(() => stop, []);
  const load = async (index: number, file?: File) => {
    if (!file) return; if (file.size > 30 * 1024 * 1024) return setNote("ミキサーで使える音源は30MBまでです");
    const ctx = new AudioContext(); try { const buffer = await ctx.decodeAudioData(await file.arrayBuffer()); setTracks(t => t.map((x, i) => (i === index ? { name: file.name, buffer, volume: index ? 0.3 : 1, pan: 0 } : x))); setNote(""); } catch { setNote("読み込めませんでした"); } finally { ctx.close(); }
  };
  const change = (index: number, key: "volume" | "pan", value: number) => {
    setTracks(t => t.map((x, i) => (i === index && x ? { ...x, [key]: value } : x)));
    const node = nodes.current[index]; if (node) (key === "volume" ? node.gain.gain : node.pan.pan).value = key === "volume" && muted[index] ? 0 : value;
  };
  const mute = (index: number) => {
    const next = muted.map((m, i) => (i === index ? !m : m)); setMuted(next);
    const node = nodes.current[index]; if (node) node.gain.gain.value = next[index] ? 0 : tracks[index]?.volume ?? 0;
  };
  const changeMaster = (value: number) => { setMaster(value); if (masterRef.current) masterRef.current.gain.value = value; };
  const preview = () => {
    stop(); const ctx = new AudioContext(); contextRef.current = ctx; const bus = ctx.createGain(); bus.gain.value = master; masterRef.current = bus; const split = ctx.createChannelSplitter(2); bus.connect(ctx.destination); bus.connect(split);
    const analysers = [0, 1].map(c => { const a = ctx.createAnalyser(); split.connect(a, c); return a; });
    nodes.current = []; tracks.forEach((t, i) => { if (t) nodes.current[i] = connect(ctx, t, bus); });
    const draw = () => { const g = meter.current?.getContext("2d"); if (!g) return; g.clearRect(0, 0, 320, 44); g.font = "12px sans-serif";
      analysers.forEach((a, row) => { const data = new Float32Array(a.fftSize); a.getFloatTimeDomainData(data); const db = 10 * Math.log10(data.reduce((s, v) => s + v * v, 0) / data.length || 1e-12); g.fillStyle = db > -3 ? "#ef4444" : "#22d7dc"; g.fillRect(16, row * 22 + 4, 250 * Math.max(0, Math.min(1, (db + 60) / 60)), 14); g.fillStyle = "#e8eef8"; g.fillText(row ? "R" : "L", 0, row * 22 + 16); g.fillText(db < -60 ? "-∞" : `${Math.round(db)}dB`, 274, row * 22 + 16); });
      frame.current = requestAnimationFrame(draw); }; draw();
  };
  const exportMix = async () => {
    const main = tracks[0] || tracks[1]; if (!main) return setNote("音源を選んでください");
    if (main.buffer.duration > 1800) return setNote("書き出しは30分までです");
    setNote("書き出し中…"); const offline = new OfflineAudioContext(2, Math.ceil(main.buffer.duration * 44100), 44100); const out = offline.createGain(); out.gain.value = master; out.connect(offline.destination); tracks.forEach(t => { if (t) connect(offline, t, out); });
    onExport(new File([toWav(await offline.startRendering())], "mix.wav", { type: "audio/wav" })); setNote("書き出して登録を開始しました");
  };
  return <section className="cms-panel mt-8"><div className="cms-panel-heading"><div><span>MIXER</span><h2>音声ミキサー</h2></div></div><div className="cms-form">
    {tracks.map((track, i) => <div key={i}><label>{i ? "BGM" : "メイン音声"}<input type="file" accept=".mp3,.wav" onChange={e => load(i, e.target.files?.[0])} /></label>
      {track && <><button type="button" className="cms-secondary" aria-pressed={muted[i]} onClick={() => mute(i)}>{muted[i] ? "ミュート中" : "ミュート"}</button><label>音量 {Math.round(track.volume * 100)}%<input type="range" min={0} max={1.5} step={0.05} value={track.volume} onChange={e => change(i, "volume", Number(e.target.value))} /></label><label>左右（L ↔ R）<input type="range" min={-1} max={1} step={0.1} value={track.pan} onChange={e => change(i, "pan", Number(e.target.value))} /></label></>}</div>)}
    <label>全体の音量 {Math.round(master * 100)}%<input type="range" min={0} max={1.5} step={0.05} value={master} onChange={e => changeMaster(Number(e.target.value))} /></label>
    <canvas ref={meter} width={320} height={44} aria-label="ミキサーの左右の音量" />
    <div className="flex flex-wrap gap-2"><button type="button" className="cms-secondary" onClick={preview}>試聴</button><button type="button" className="cms-secondary" onClick={stop}>停止</button><button type="button" className="cms-primary" onClick={exportMix}>書き出して登録</button></div>
    {note && <p>{note}</p>}</div></section>;
}
