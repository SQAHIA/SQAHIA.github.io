// 番組表の枠と音源の長さ、次の時報との差を計算する
export type Slot = { date: string; start: string; end: string; title: string };

export function parseEpg(text: string): Slot[] {
  return text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith("#")).map(l => l.split("|").map(x => x.trim()))
    .filter(f => f.length === 6).map(([date, start, end, title]) => ({ date, start, end, title }));
}
const seconds = (time: string) => time.split(":").reduce((a, v, i) => a + Number(v) * [3600, 60, 1][i], 0);
// 正なら枠が余る(ギャップ)、負ならはみ出る(オーバーラン)
export function slotDifference(slot: Slot, duration: number) {
  let length = seconds(slot.end) - seconds(slot.start);
  if (length <= 0) length += 86400;
  return length - duration;
}
export function nextSignal(timeMs: number, minutes: number) {
  const unit = minutes * 60000;
  return Math.ceil(timeMs / unit) * unit;
}
export function formatSeconds(value: number) {
  const v = Math.abs(Math.round(value));
  return `${Math.floor(v / 60)}分${String(v % 60).padStart(2, "0")}秒`;
}
