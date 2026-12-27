import { useEffect, useState } from "react";
import { api } from "@/components/CmsTools";
import { apiUrl } from "@/lib/api";

type Status = { publicKey: boolean; commands: boolean; webhook: boolean };
export default function DiscordAdmin() {
  const [status, setStatus] = useState<Status | null>(null); const [note, setNote] = useState("");
  useEffect(() => { api("/api/podcast/discord").then(setStatus).catch(e => setNote(e.message)); }, []);
  const run = (path: string, done: string) => { setNote("処理中…"); api(path, { method: "POST" }).then(() => setNote(done)).catch(e => setNote(e.message)); };
  const mark = (ok?: boolean) => (ok ? "設定済み" : "未設定");
  return <section className="cms-panel"><div className="cms-panel-heading"><div><span>DISCORD</span><h2>Discord連携</h2></div></div><div className="cms-list">
    <p>署名の検証キー: {mark(status?.publicKey)} / コマンド登録用: {mark(status?.commands)} / 放送開始通知: {mark(status?.webhook)}</p>
    <p style={{ overflowWrap: "anywhere" }}>Interactions Endpoint URL: {apiUrl("/api/discord/interactions")}</p>
    <div className="flex flex-wrap gap-2"><button type="button" className="cms-primary" onClick={() => run("/api/podcast/discord/register", "コマンドを登録しました")}>コマンドを登録</button><button type="button" className="cms-secondary" onClick={() => run("/api/podcast/discord/test", "テスト通知を送りました")}>テスト通知</button></div>
    {note && <p role="status">{note}</p>}</div></section>;
}
