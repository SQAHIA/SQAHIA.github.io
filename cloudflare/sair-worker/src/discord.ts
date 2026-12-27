// S-AIR Official: HTTPのInteraction方式（常時接続のBotサーバーは不要）。番組情報はCMSのD1を正とする
type Env = { DB: D1Database; DISCORD_PUBLIC_KEY?: string; DISCORD_APPLICATION_ID?: string; DISCORD_BOT_TOKEN?: string; DISCORD_WEBHOOK_URL?: string };
const SITE = "https://sqahia.github.io/s-air/";
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
// 投稿や番組名に @everyone などがあっても通知しない
const say = (content: string, ephemeral = false) => json({ type: 4, data: { content: content.slice(0, 1900), allowed_mentions: { parse: [] }, ...(ephemeral ? { flags: 64 } : {}) } });
const bytes = (hex: string) => new Uint8Array((hex.match(/../g) || []).map(x => parseInt(x, 16)));
const jst = () => new Date(Date.now() + 9 * 3600_000).toISOString();

export const COMMANDS = [
  { name: "onair", description: "現在放送中の番組を表示" },
  { name: "next", description: "次の番組と開始時刻を表示" },
  { name: "schedule", description: "番組表を表示", options: [{ type: 3, name: "date", description: "日付 例: 2027-01-05（省略すると今日）", required: false }] },
  { name: "listen", description: "S-AIRを聴くページ" },
  { name: "status", description: "サービスの状況" },
  { name: "message", description: "番組へお便りを送る" },
];

async function slots(e: Env) {
  const row = await e.DB.prepare("SELECT content FROM podcast_epg WHERE id=1").first<{ content: string }>();
  return (row?.content || "").split(/\r?\n/).filter(l => l && !l.startsWith("#")).map(l => l.split("|").map(x => x.trim()))
    .filter(f => f.length === 6).map(([date, start, end, title]) => {
      const at = Date.parse(`${date}T${start.padStart(5, "0")}+09:00`); let to = Date.parse(`${date}T${end.padStart(5, "0")}+09:00`);
      if (to <= at) to += 86400_000;
      return { date, start, end, title, at, to };
    }).filter(s => Number.isFinite(s.at) && Number.isFinite(s.to)).sort((a, b) => a.at - b.at);
}
const onAirEpisode = (e: Env) => e.DB.prepare("SELECT ep.title,s.name AS showName FROM podcast_broadcast b JOIN podcast_episodes ep ON ep.id=b.episodeId JOIN podcast_shows s ON s.id=ep.showId WHERE b.id=1 AND b.status='on_air'").first<{ title: string; showName: string }>();

async function command(e: Env, name: string, options: { name: string; value: string }[]) {
  if (name === "listen") return say(`S-AIRを聴く: ${SITE}`);
  if (name === "status") return say(`API: 稼働中\n放送: ${(await onAirEpisode(e)) ? "オンエア中" : "停止中"}\n（リスナーの端末で再生できるかは確認していません）`, true);
  if (name === "onair") {
    const live = await onAirEpisode(e);
    if (live) return say(`**S-AIR | NOW ON AIR**\n番組名: ${live.showName}\nエピソード: ${live.title}\nチャンネル: InDaily\n${SITE}`);
    const slot = (await slots(e)).find(s => s.at <= Date.now() && Date.now() < s.to);
    return say(slot ? `現在はオンエア操作がされていません。番組表の予定: ${slot.title}（${slot.start}〜${slot.end}）` : "現在放送中の番組はありません");
  }
  if (name === "next") {
    const slot = (await slots(e)).find(s => s.at > Date.now());
    return say(slot ? `次の番組: **${slot.title}**\n${slot.date} ${slot.start}〜${slot.end}（日本時間）` : "次の予定は登録されていません");
  }
  if (name === "schedule") {
    const date = options.find(o => o.name === "date")?.value || jst().slice(0, 10);
    const list = (await slots(e)).filter(s => s.date === date);
    return say(list.length ? `**${date} の番組表（InDaily）**\n` + list.map(s => `${s.start}〜${s.end} ${s.title}`).join("\n") : `${date} の番組表はありません`);
  }
  return say("未対応のコマンドです", true);
}

const input = (custom_id: string, label: string, style: number, max_length: number) => ({ type: 1, components: [{ type: 4, custom_id, label, style, max_length, required: true }] });

export async function interactions(r: Request, e: Env): Promise<Response> {
  const signature = r.headers.get("X-Signature-Ed25519") || "", timestamp = r.headers.get("X-Signature-Timestamp") || "", raw = await r.text();
  let valid = false;
  try {
    const key = await crypto.subtle.importKey("raw", bytes(e.DISCORD_PUBLIC_KEY || ""), { name: "Ed25519" }, false, ["verify"]);
    valid = await crypto.subtle.verify({ name: "Ed25519" }, key, bytes(signature), new TextEncoder().encode(timestamp + raw));
  } catch { valid = false; }
  if (!valid) return new Response("invalid request signature", { status: 401 });
  const d = JSON.parse(raw);
  if (d.type === 1) return json({ type: 1 });
  if (d.type === 2 && d.data.name === "message") return json({ type: 9, data: { custom_id: "letter", title: "S-AIRへのお便り", components: [input("name", "ラジオネーム", 1, 40), input("body", "本文（個人情報は書かないでください）", 2, 1000)] } });
  if (d.type === 2) return command(e, d.data.name, d.data.options || []);
  if (d.type === 5 && d.data.custom_id === "letter") {
    const values: Record<string, string> = {};
    for (const row of d.data.components) for (const c of row.components) values[c.custom_id] = String(c.value || "").trim();
    if (!values.name || !values.body) return say("ラジオネームと本文を入力してください", true);
    const key = "discord:" + (d.member?.user?.id || d.user?.id || "unknown"), now = Math.floor(Date.now() / 1000);
    const count = await e.DB.prepare("INSERT INTO podcast_login_attempts(ipHash,count,resetAt) VALUES(?1,1,?2+600) ON CONFLICT(ipHash) DO UPDATE SET count=CASE WHEN resetAt>?2 THEN count+1 ELSE 1 END, resetAt=CASE WHEN resetAt>?2 THEN resetAt ELSE ?2+600 END RETURNING count").bind(key, now).first<{ count: number }>();
    if (Number(count?.count) > 3) return say("投稿が続いています。10分ほど待ってください", true);
    await e.DB.prepare("CREATE TABLE IF NOT EXISTS podcast_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, episodeId INTEGER, name TEXT NOT NULL, showName TEXT, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'unread', reply TEXT, createdAt TEXT NOT NULL DEFAULT (datetime('now')))").run();
    await e.DB.prepare("INSERT INTO podcast_messages(kind,name,showName,body) VALUES('letter',?,?,?)").bind(values.name.slice(0, 40), "Discord", values.body.slice(0, 1000)).run();
    return say("お便りを受け付けました。ありがとうございます", true);
  }
  return say("未対応の操作です", true);
}

async function post(e: Env, content: string) {
  if (!/^https:\/\/discord\.com\/api\/webhooks\//.test(e.DISCORD_WEBHOOK_URL || "")) return false;
  try {
    const res = await fetch(e.DISCORD_WEBHOOK_URL!, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, allowed_mentions: { parse: [] } }), signal: AbortSignal.timeout(4000) });
    if (!res.ok) console.error("Discord webhook failed", res.status);
    return res.ok;
  } catch (error) { console.error("Discord webhook failed", error); return false; }
}
// 放送開始の操作が成功したときに呼ぶ。失敗しても放送は止めない
export async function notifyOnAir(e: Env) {
  const live = await onAirEpisode(e);
  if (live) await post(e, `**S-AIR | NOW ON AIR**\n番組名: ${live.showName}\nエピソード: ${live.title}\nチャンネル: InDaily\n[今すぐ聴く](${SITE})`);
}

// ログイン確認後に呼ぶ
export async function adminDiscord(r: Request, e: Env, p: string): Promise<Response | null> {
  if (p === "/api/podcast/discord" && r.method === "GET") return json({ publicKey: Boolean(e.DISCORD_PUBLIC_KEY), commands: Boolean(e.DISCORD_APPLICATION_ID && e.DISCORD_BOT_TOKEN), webhook: Boolean(e.DISCORD_WEBHOOK_URL) });
  if (p === "/api/podcast/discord/test" && r.method === "POST") return (await post(e, "S-AIR Official のテスト通知です")) ? json({ ok: true }) : json({ error: "送信できません。DISCORD_WEBHOOK_URL を確認してください" }, 502);
  if (p === "/api/podcast/discord/register" && r.method === "POST") {
    if (!e.DISCORD_APPLICATION_ID || !e.DISCORD_BOT_TOKEN) return json({ error: "DISCORD_APPLICATION_ID と DISCORD_BOT_TOKEN を設定してください" }, 503);
    const res = await fetch(`https://discord.com/api/v10/applications/${encodeURIComponent(e.DISCORD_APPLICATION_ID)}/commands`, { method: "PUT", headers: { Authorization: "Bot " + e.DISCORD_BOT_TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(COMMANDS) });
    return res.ok ? json({ ok: true, count: COMMANDS.length }) : json({ error: "Discordへの登録に失敗しました（" + res.status + "）" }, 502);
  }
  return null;
}
