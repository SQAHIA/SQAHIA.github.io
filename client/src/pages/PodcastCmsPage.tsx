import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Database, FileAudio, LogIn, Pause, Plus, Radio, Trash2, Upload, X } from "lucide-react";
import PodcastPlayer, { type PodcastEpisode } from "@/components/PodcastPlayer";
import PodcastEpgEditor from "@/components/PodcastEpgEditor";
import EpisodeManager from "@/components/EpisodeManager";
import PageEditor from "@/components/PageEditor";
import DiscordAdmin from "@/components/DiscordAdmin";
import { RightsAdmin, SponsorAdmin } from "@/components/Rights";
import { History, PollAdmin } from "@/components/Polls";
import { Inbox } from "@/components/Listener";
import Recaptcha from "@/components/Recaptcha";
import { BroadcastSettings, MediaLibrary, Mixer, ScheduleCheck, loudnessWarnings, measureDuration } from "@/components/CmsTools";
import { analyzeFile } from "@/lib/loudness";
import "@/styles/cms-ui.css";

const PAGES = [["home", "ホーム"], ["onair", "オンエア"], ["shows", "番組"], ["upload", "音声登録"], ["library", "ライブラリ"], ["episodes", "エピソード"], ["mixer", "ミキサー"], ["inbox", "お便り"], ["schedule", "番組表"], ["settings", "放送設定"], ["rights", "権利管理"], ["sponsors", "スポンサー"], ["discord", "Discord"], ["pages", "ページ編集"], ["history", "操作履歴"]] as const;
function useHashPage() {
  const read = () => PAGES.find(([key]) => `#${key}` === window.location.hash)?.[0] ?? "home";
  const [page, setPage] = useState<string>(read);
  useEffect(() => { const change = () => { setPage(read()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", change); return () => window.removeEventListener("hashchange", change); }, []);
  return page;
}
import { apiFetch, apiUrl, authToken, setAuthToken } from "@/lib/api";

type Show = { id: number; slug: string; name: string; description: string; coverImageUrl: string | null; category: string; creator: string; status: "draft" | "published" | "archived" };
type Media = { id: number; stableUrl: string; storageKey: string; originalName: string; mimeType: string; sizeBytes: number; durationSeconds: number | null };
type Auth = { authenticated: boolean; admin: boolean; apiUnavailable?: boolean; user?: { name?: string; email?: string } };
type Dashboard = { shows: number; publishedEpisodes: number; draftEpisodes: number; totalBytes: number; totalPlays: number; recent: PodcastEpisode[] };
type Broadcast = { startedAtUnixMs: number | null; settings?: { signalMinutes: number };  status: "off_air" | "on_air"; episodeId: number | null; startedAt: string | null; listeners: number; episode?: PodcastEpisode | null };

const json = async (url: string, options?: RequestInit) => { const response = await apiFetch(url, { ...options, headers: { "Content-Type": "application/json", ...(options?.headers || {}) } }); const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.error || "処理に失敗しました"); return body; };
const initialShow = { name: "", description: "", coverImageUrl: "", category: "Special", creator: "SQAHIA Digital", status: "draft" as Show["status"] };
const initialEpisode = { title: "", description: "", episodeNumber: "", category: "Special", publishAt: "", status: "draft", thumbnailUrl: "" };
function formatBytes(bytes: number) { if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`; return `${(bytes / 1024 / 1024).toFixed(1)} MB`; }
function Status({ children }: { children: string }) { return <span className={`cms-status cms-status-${children.toLowerCase()}`}>{children}</span>; }

export default function PodcastCmsPage() {
  const [auth, setAuth] = useState<Auth | null>(null); const [password, setPassword] = useState(""); const [dashboard, setDashboard] = useState<Dashboard | null>(null); const [shows, setShows] = useState<Show[]>([]); const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]); const [showForm, setShowForm] = useState(initialShow); const [episodeForm, setEpisodeForm] = useState(initialEpisode); const [editingShow, setEditingShow] = useState<number | null>(null); const [media, setMedia] = useState<Media | null>(null); const [uploadProgress, setUploadProgress] = useState(0); const [uploading, setUploading] = useState(false); const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [broadcast, setBroadcast] = useState<Broadcast | null>(null); const [broadcastEpisodeId, setBroadcastEpisodeId] = useState(""); const fileRef = useRef<HTMLInputElement>(null); const cancelledRef = useRef(false); const page = useHashPage(); const [libraryVersion, setLibraryVersion] = useState(0); const [warnings, setWarnings] = useState<string[]>([]); const [storage, setStorage] = useState<"github" | "ia">("github"); const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [siteKey, setSiteKey] = useState<string | null>(null); const [captcha, setCaptcha] = useState(""); const [captchaRound, setCaptchaRound] = useState(0);
  useEffect(() => { json("/api/auth/config").then(c => setSiteKey(c.recaptchaSiteKey || null)).catch(() => {}); }, []);
  const load = useCallback(async () => { const [d, s, e] = await Promise.all([json("/api/podcast/dashboard"), json("/api/podcast/shows"), json("/api/podcast/episodes")]); setDashboard(d); setShows(s); setEpisodes(e); }, []);
  const refreshBroadcast = useCallback(() => { json("/api/podcast/broadcast").then(setBroadcast).catch(e => setError(e.message)); }, []);
  useEffect(() => { json("/api/auth/me").then(setAuth).catch(e => { setAuth({ authenticated: false, admin: false, apiUnavailable: true }); setError(e.message); }); }, []);
  useEffect(() => { if (auth?.admin) { load().catch(e => setError(e.message)); refreshBroadcast(); const timer = window.setInterval(refreshBroadcast, 4000); return () => window.clearInterval(timer); } }, [auth, load, refreshBroadcast]);
  const notify = (text: string) => { setMessage(text); setError(""); window.setTimeout(() => setMessage(""), 3500); };
  const loginWithPassword = async (event: React.FormEvent) => { event.preventDefault(); if (siteKey && !captcha) return setError("「私はロボットではありません」にチェックしてください"); try { const result = await json("/api/auth/password-login", { method: "POST", body: JSON.stringify({ password, recaptchaToken: captcha }) }); setAuthToken(result.token || null); setPassword(""); setAuth(await json("/api/auth/me")); notify("管理者としてログインしました"); } catch (e) { setError((e as Error).message); setCaptcha(""); setCaptchaRound(n => n + 1); } };
  const saveShow = async (event: React.FormEvent) => { event.preventDefault(); try { if (editingShow) await json(`/api/podcast/shows/${editingShow}`, { method: "PATCH", body: JSON.stringify(showForm) }); else await json("/api/podcast/shows", { method: "POST", body: JSON.stringify(showForm) }); setShowForm(initialShow); setEditingShow(null); await load(); notify("番組を保存しました"); } catch (e) { setError((e as Error).message); } };
  const archiveShow = async (id: number) => { if (!window.confirm("この番組をアーカイブしますか？")) return; try { await json(`/api/podcast/shows/${id}`, { method: "DELETE" }); await load(); notify("番組をアーカイブしました"); } catch (e) { setError((e as Error).message); } };
  const deleteShow = async (id: number, name: string) => { if (!window.confirm(`番組「${name}」とそのエピソードを完全に削除します。音声ファイルはライブラリに残ります。`)) return; try { await json(`/api/podcast/shows/${id}/permanent`, { method: "DELETE" }); await load(); setLibraryVersion(n => n + 1); notify("番組を削除しました"); } catch (e) { setError((e as Error).message); } };
  const putAudio = (path: string, data: Blob, mimeType: string, onProgress: (loaded: number) => void) => new Promise<{ status: number; body: any }>((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhrRef.current = xhr;
    xhr.open("PUT", apiUrl(path)); 
    xhr.setRequestHeader("Content-Type", mimeType); xhr.setRequestHeader("X-SQAHIA-Request", "1");
    const token = authToken(); if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = event => onProgress(event.loaded);
    xhr.onload = () => { let body: any = {}; try { body = JSON.parse(xhr.responseText); } catch { /* JSON以外の応答 */ } resolve({ status: xhr.status, body }); };
    xhr.onerror = () => reject(new Error("通信に失敗しました。接続を確認してもう一度お試しください"));
    xhr.onabort = () => reject(new DOMException("aborted", "AbortError"));
    xhr.send(data);
  });
  const upload = async (file: File) => {
    setError(""); const lower = file.name.toLowerCase(); const mimeType = lower.endsWith(".mp3") ? "audio/mpeg" : lower.endsWith(".wav") ? "audio/wav" : "";
    if (!mimeType) return setError("MP3またはWAVのみアップロードできます");
    if (file.size > 1_990_000_000) return setError("ファイルサイズは1.99GB以下にしてください");
    if (storage === "ia" && !window.confirm("この音声の権利を持っています（または許可を得ています）。Internet Archiveに公開され、誰でも取得できるようになります。アップロードしますか？")) { if (fileRef.current) fileRef.current.value = ""; return; }
    setUploading(true); setUploadProgress(0); setMedia(null); cancelledRef.current = false;
    const progress = (bytes: number) => setUploadProgress(Math.min(100, Math.round(bytes / file.size * 100)));
    let uploadId = ""; setWarnings([]);
    const url = URL.createObjectURL(file);
    const durationSeconds = await measureDuration(url); URL.revokeObjectURL(url);
    const loudness = await analyzeFile(file).catch(() => null);
    setWarnings(loudness ? loudnessWarnings(loudness.lufs, loudness.peak) : ["このファイルは音量を自動測定できません（WAV、または30MB以下のMP3が対象）"]);
    try {
      let saved: any;
      if (storage === "github" && file.size <= 95 * 1024 * 1024) {
        const result = await putAudio(`/api/podcast/media/upload?name=${encodeURIComponent(file.name)}`, file, mimeType, progress);
        if (result.status !== 201) throw new Error(result.body.error || `アップロードに失敗しました（${result.status}）`);
        saved = result.body;
      } else {
        const started = await json("/api/podcast/media/multipart", { method: "POST", body: JSON.stringify({ name: file.name, mimeType, size: file.size, storage }) });
        uploadId = started.uploadId;
        for (let n = 0; n < started.partCount; n++) {
          const offset = n * started.partSize; const part = file.slice(offset, offset + started.partSize);
          for (let attempt = 1; ; attempt++) {
            if (cancelledRef.current) throw new DOMException("aborted", "AbortError");
            try {
              const result = await putAudio(`/api/podcast/media/multipart/${uploadId}/${n}`, part, mimeType, loaded => progress(offset + loaded));
              if (result.status !== 200) throw new Error(result.body.error || `アップロードに失敗しました（${result.status}）`);
              break;
            } catch (e) { if (attempt >= 3 || (e as Error).name === "AbortError") throw e; }
          }
        }
        saved = await json(`/api/podcast/media/multipart/${uploadId}/complete`, { method: "POST" });
      }
      await json(`/api/podcast/media/${saved.id}/info`, { method: "PUT", body: JSON.stringify({ durationSeconds, lufs: loudness?.lufs, peak: loudness?.peak }) }).catch(() => {});
      setLibraryVersion(n => n + 1); setMedia(saved); notify("音声ファイルを保存しました。続けてエピソードを保存してください"); await load();
    } catch (e) {
      if (uploadId) await json(`/api/podcast/media/multipart/${uploadId}`, { method: "DELETE" }).catch(() => {});
      if ((e as Error).name === "AbortError") notify("アップロードを中断しました"); else setError((e as Error).message);
    } finally { xhrRef.current = null; setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const saveEpisode = async (event: React.FormEvent) => { event.preventDefault(); if (!media) return setError("先に音声ファイルをアップロードしてください"); try { await json("/api/podcast/episodes", { method: "POST", body: JSON.stringify({ ...episodeForm, showId: Number((document.getElementById("episode-show") as HTMLSelectElement).value), mediaId: media.id, episodeNumber: episodeForm.episodeNumber ? Number(episodeForm.episodeNumber) : null, publishAt: episodeForm.publishAt ? new Date(episodeForm.publishAt).toISOString().slice(0, 23).replace("T", " ") : null }) }); setEpisodeForm(initialEpisode); setMedia(null); await load(); notify("エピソードを保存しました"); } catch (e) { setError((e as Error).message); } };
  const setEpisodeStatus = async (episode: PodcastEpisode, status: string) => { try { await json(`/api/podcast/episodes/${episode.id}`, { method: "PATCH", body: JSON.stringify({ status }) }); await load(); notify("公開状態を更新しました"); } catch (e) { setError((e as Error).message); } };
  const startBroadcast = async () => { if (!broadcastEpisodeId) return setError("オンエアする公開済みエピソードを選択してください"); try { setBroadcast(await json("/api/podcast/broadcast/start", { method: "POST", body: JSON.stringify({ episodeId: Number(broadcastEpisodeId) }) })); notify("オンエアを開始しました"); } catch (e) { setError((e as Error).message); } };
  const stopBroadcast = async () => { try { setBroadcast(await json("/api/podcast/broadcast/stop", { method: "POST" })); notify("オンエアを停止しました"); } catch (e) { setError((e as Error).message); } };
  const cancelUpload = () => { cancelledRef.current = true; xhrRef.current?.abort(); };
  const logout = () => json("/api/auth/logout", { method: "POST" }).catch(() => {}).finally(() => { setAuthToken(null); window.location.reload(); });
  if (!auth) return <div className="cms-loading">CONTROL ROOM / AUTH CHECK...</div>;
  if (auth.apiUnavailable) return <div className="cms-gate"><Database size={28} /><p className="cms-kicker">CMS API / NOT CONNECTED</p><h1>APIに接続できません。</h1><p>時間をおいて再読み込みしてください。</p><a className="cms-primary" href="/podcast">公開Podcastへ戻る</a></div>;
  if (!auth.authenticated) return <div className="cms-gate"><Radio size={28} /><p className="cms-kicker">SQAHIA PODCAST CMS</p><h1>管理者ログインが必要です。</h1><p>管理者パスワードで認証してください。パスワード認証には試行回数制限があります。</p><form onSubmit={loginWithPassword} className="cms-form cms-login-form"><label>管理者パスワード<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>{siteKey && <Recaptcha key={captchaRound} siteKey={siteKey} onToken={setCaptcha} />}<button className="cms-primary" type="submit"><LogIn size={16} />パスワードでログイン</button></form><a className="cms-text-link" href="/podcast">公開Podcastへ戻る</a>{error && <div className="cms-error">{error}</div>}</div>;
  if (!auth.admin) return <div className="cms-gate"><X size={28} /><p className="cms-kicker">ACCESS DENIED / 403</p><h1>管理者権限がありません。</h1><p>認証済みですが、Podcast CMSの許可リストに登録されていません。</p><button className="cms-secondary" onClick={logout}>ログアウト</button></div>;
  return <div className="cms-site"><header className="cms-header"><a href="/podcast" className="flex items-center gap-3"><span className="cms-logo"><Radio size={16} /></span><span><strong>SQAHIA PODCAST</strong><small>CMS / CONTROL ROOM</small></span></a><div className="flex items-center gap-4"><span className="cms-user">{auth.user?.name || auth.user?.email || "ADMIN"}</span><button className="cms-text-link" onClick={logout}>ログアウト</button></div></header><div className="cms-layout"><nav className="cms-nav" aria-label="管理メニュー">{PAGES.map(([key, label]) => <a key={key} href={`#${key}`} aria-current={page === key ? "page" : undefined}>{label}</a>)}{uploading && <span role="status">アップロード中 {uploadProgress}%</span>}</nav><main className="cms-main"><div hidden={page !== "home"} style={page !== "home" ? { display: "none" } : undefined} className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="cms-kicker">01 / OPERATIONAL AUDIO</p><h1>公開を、判断できる状態へ。</h1><p className="cms-lede">番組、音声、公開日時、RSS、オンエアを一つの運用面で管理します。</p></div><a href="/podcast" className="cms-secondary">公開ページを見る ↗</a></div>{message && <div className="cms-success"><Check size={16} />{message}</div>}{error && <div className="cms-error">{error}</div>}
    <div data-page="home" hidden={page !== "home"}><section className="cms-metrics">{[["SHOWS", dashboard?.shows || 0], ["PUBLISHED", dashboard?.publishedEpisodes || 0], ["DRAFTS", dashboard?.draftEpisodes || 0], ["STORAGE", formatBytes(dashboard?.totalBytes || 0)], ["PLAYS", dashboard?.totalPlays || 0]].map(([label, value]) => <div key={String(label)}><span>{label}</span><strong>{value}</strong></div>)}</section>
    </div>
    <div data-page="onair" hidden={page !== "onair"}><section className="cms-panel mt-8"><div className="cms-panel-heading"><div><span>02 / BROADCAST CONTROL</span><h2>オンエア制御</h2></div><Radio size={18} className="text-[#22d7dc]" /></div><div className="cms-broadcast-control"><div><Status>{broadcast?.status === "on_air" ? "ON AIR" : "OFF AIR"}</Status><strong>{broadcast?.status === "on_air" ? broadcast.episode?.title || "放送中" : "現在オンエアなし"}</strong><small>公開ページの参加者は同じ開始時刻へ同期します。自動再生は行いません。</small></div><div className="flex flex-wrap gap-3"><select className="cms-inline-select" value={broadcastEpisodeId} onChange={e => setBroadcastEpisodeId(e.target.value)} aria-label="オンエアするエピソード"><option value="">公開済みエピソードを選択</option>{episodes.filter(e => e.status === "published").map(e => <option value={e.id} key={e.id}>{e.title}</option>)}</select>{broadcast?.status === "on_air" ? <button className="cms-secondary" onClick={stopBroadcast}><Pause size={16} />停止</button> : <button className="cms-primary" onClick={startBroadcast}><Radio size={16} />オンエア開始</button>}</div></div><p className="cms-note-inline">同接: {broadcast?.listeners || 0} / 30秒以内にheartbeatを送った公開ページ接続数</p></section>
    </div>
    <div data-page="shows" hidden={page !== "shows"}><section className="cms-panel"><div className="cms-panel-heading"><div><span>03 / SHOW MANAGEMENT</span><h2>{editingShow ? "番組を編集" : "番組を登録"}</h2></div>{editingShow && <button className="cms-text-link" onClick={() => { setEditingShow(null); setShowForm(initialShow); }}>キャンセル</button>}</div><form onSubmit={saveShow} className="cms-form"><label>番組名<input required value={showForm.name} onChange={e => setShowForm({ ...showForm, name: e.target.value })} placeholder="例：SQAHIA SIGNAL" /></label><label>説明<textarea required value={showForm.description} onChange={e => setShowForm({ ...showForm, description: e.target.value })} /></label><div className="grid gap-4 sm:grid-cols-2"><label>カテゴリー<select value={showForm.category} onChange={e => setShowForm({ ...showForm, category: e.target.value })}>{["Documentary", "Technology", "Business", "Entertainment", "What If", "Science", "History", "Special"].map(x => <option key={x}>{x}</option>)}</select></label><label>制作者<input value={showForm.creator} onChange={e => setShowForm({ ...showForm, creator: e.target.value })} /></label></div><label>カバー画像URL（任意）<input value={showForm.coverImageUrl} onChange={e => setShowForm({ ...showForm, coverImageUrl: e.target.value })} /></label><label>公開状態<select value={showForm.status} onChange={e => setShowForm({ ...showForm, status: e.target.value as Show["status"] })}><option value="draft">下書き</option><option value="published">公開</option></select></label><button className="cms-primary" type="submit"><Plus size={16} />{editingShow ? "番組を更新" : "番組を作成"}</button></form><div className="cms-list">{shows.filter(s => s.status !== "archived").map(show => <div className="cms-list-row" key={show.id}><div><Status>{show.status === "published" ? "PUBLISHED" : "DRAFT"}</Status><strong>{show.name}</strong><small>/podcast/show/{show.slug}</small></div><div className="flex gap-2"><button className="cms-icon-button" title="RSS URLをコピー" onClick={() => navigator.clipboard.writeText(apiUrl(`/api/podcast/rss/${show.slug}`)).then(() => notify("RSS URLをコピーしました")).catch(() => setError("クリップボードへコピーできませんでした"))}><Copy size={15} /></button><button className="cms-icon-button" title="編集" onClick={() => { setEditingShow(show.id); setShowForm({ name: show.name, description: show.description, coverImageUrl: show.coverImageUrl || "", category: show.category, creator: show.creator, status: show.status }); }}><FileAudio size={15} /></button><button className="cms-icon-button danger" title="アーカイブ" onClick={() => archiveShow(show.id)}><Trash2 size={15} /></button><button type="button" className="cms-text-link" onClick={() => deleteShow(show.id, show.name)}>完全削除</button></div></div>)}</div></section>
    </div>
    <div data-page="upload" hidden={page !== "upload"}><section className="cms-panel"><div className="cms-panel-heading"><div><span>04 / AUDIO INGEST</span><h2>MP3 / WAVを登録</h2></div><Database size={18} className="text-[#22d7dc]" /></div><label className="mb-3 block text-sm">保存先 <select className="cms-inline-select" value={storage} disabled={uploading} onChange={e => setStorage(e.target.value as "github" | "ia")}><option value="github">GitHub Releases</option><option value="ia">Internet Archive（公開・反映に数分以上）</option></select></label><div className="cms-dropzone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file) upload(file); }} onClick={() => !uploading && fileRef.current?.click()}><input ref={fileRef} hidden type="file" accept="audio/mpeg,audio/wav,audio/x-wav,.mp3,.wav" onChange={e => { const file = e.target.files?.[0]; if (file) upload(file); }} /><Upload size={25} /><strong>{uploading ? `アップロード中 ${uploadProgress}%` : "MP3 / WAVを選択またはドロップ"}</strong><small>audio/mpeg / audio/wav / 最大1.99GB</small>{uploading && <div className="cms-progress"><i style={{ width: `${uploadProgress}%` }} /></div>}</div>{uploading && <button className="cms-secondary mt-3" onClick={cancelUpload}>キャンセル</button>}{warnings.map(w => <p key={w} style={{ color: "#facc15" }}>⚠ {w}</p>)}{media && <div className="cms-media-ready"><Check size={16} /><div><strong>{media.originalName}</strong><small>{formatBytes(media.sizeBytes)} / 保存済み</small></div></div>}<form onSubmit={saveEpisode} className="cms-form mt-7"><label>番組<select id="episode-show" required defaultValue=""><option value="" disabled>番組を選択</option>{shows.filter(s => s.status !== "archived").map(show => <option value={show.id} key={show.id}>{show.name}</option>)}</select></label><label>エピソードタイトル<input required value={episodeForm.title} onChange={e => setEpisodeForm({ ...episodeForm, title: e.target.value })} /></label><label>説明<textarea required value={episodeForm.description} onChange={e => setEpisodeForm({ ...episodeForm, description: e.target.value })} /></label><div className="grid gap-4 sm:grid-cols-2"><label>番号<input type="number" min="1" value={episodeForm.episodeNumber} onChange={e => setEpisodeForm({ ...episodeForm, episodeNumber: e.target.value })} /></label><label>公開日時（任意）<input type="datetime-local" value={episodeForm.publishAt} onChange={e => setEpisodeForm({ ...episodeForm, publishAt: e.target.value })} /></label></div><label>状態<select value={episodeForm.status} onChange={e => setEpisodeForm({ ...episodeForm, status: e.target.value })}><option value="draft">下書き</option><option value="private">非公開</option><option value="published">公開</option></select></label><button className="cms-primary" type="submit" disabled={!media || uploading}><Check size={16} />エピソードを保存</button></form></section></div>
    <div data-page="library" hidden={page !== "library"}><MediaLibrary version={libraryVersion} onSelect={item => { setMedia(item as unknown as Media); window.location.hash = "upload"; notify("音声を選びました。エピソードを入力して保存してください"); }} />
    </div>
    <div data-page="mixer" hidden={page !== "mixer"}><Mixer onExport={upload} /></div>
    <div data-page="settings" hidden={page !== "settings"}><BroadcastSettings version={libraryVersion} /></div>
    <div data-page="schedule" hidden={page !== "schedule"}><ScheduleCheck episodes={episodes} broadcast={broadcast} />
    <PodcastEpgEditor /></div>
    <div data-page="inbox" hidden={page !== "inbox"}>{page === "inbox" && <><Inbox /><PollAdmin episodes={episodes} /></>}</div>
    <div data-page="rights" hidden={page !== "rights"}>{page === "rights" && <RightsAdmin />}</div>
    <div data-page="sponsors" hidden={page !== "sponsors"}>{page === "sponsors" && <SponsorAdmin />}</div>
    <div data-page="discord" hidden={page !== "discord"}>{page === "discord" && <DiscordAdmin />}</div>
    <div data-page="pages" hidden={page !== "pages"}>{page === "pages" && <PageEditor />}</div>
    <div data-page="history" hidden={page !== "history"}>{page === "history" && <History />}</div>
    <div data-page="episodes" hidden={page !== "episodes"}>
    <EpisodeManager episodes={episodes} shows={shows} onChanged={() => { load().catch(e => setError(e.message)); }} renderRow={episode => <div className="cms-list-row" key={episode.id}><div><Status>{episode.status.toUpperCase()}</Status><strong>{episode.title}</strong><small>{episode.showName || "番組"} / {episode.media?.originalName || "audio"}</small></div><div className="flex items-center gap-2"><PodcastPlayer episode={episode} compact /><select aria-label={`${episode.title}の公開状態`} className="cms-inline-select" value={episode.status} onChange={e => setEpisodeStatus(episode, e.target.value)}><option value="draft">下書き</option><option value="private">非公開</option><option value="published">公開</option><option value="archived">アーカイブ</option></select></div></div>} />
    </div>
    <div data-page="home" hidden={page !== "home"}><section className="cms-note mt-8"><span>SYSTEM STATUS</span><p><strong>DATABASE</strong> {dashboard ? "CONNECTED" : "CHECKING"}　<strong>STORAGE</strong> GitHub Releases（アップロードした音声は下書きでも公開URLになります）　<strong>RSS</strong> 番組ごとに自動生成　<strong>BROADCAST</strong> D1同期</p><small>画像アップロードと音声の形式変換は未実装です。</small></section></div></main></div></div>;
}
