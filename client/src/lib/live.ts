import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export const HEARTBEAT_MS = 60_000;

function clientId() {
  const key = "sqahia-podcast-client";
  const current = localStorage.getItem(key);
  if (current) return current;
  const value = `${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`}`.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 72).padEnd(12, "0");
  localStorage.setItem(key, value);
  return value;
}

// 60秒に1回の通知の応答で、放送状況・聴取人数・満員かどうかを受け取る
export function useLiveBroadcast<T extends { serverUnixMs: number }>() {
  const [broadcast, setBroadcast] = useState<T | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [full, setFull] = useState(false);
  useEffect(() => {
    let active = true;
    const id = clientId();
    const beat = async () => {
      const sent = Date.now();
      try {
        const response = await apiFetch("/api/podcast/presence", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: id }) });
        if (!response.ok) return;
        const value = await response.json();
        if (!active) return;
        setBroadcast(value); setFull(Boolean(value.full));
        if (Number.isFinite(value.serverUnixMs)) setClockOffsetMs(value.serverUnixMs - Math.round((sent + Date.now()) / 2));
      } catch {
        // 一時的な通信エラーでは直前の状態を保つ
      }
    };
    void beat();
    const timer = window.setInterval(() => void beat(), HEARTBEAT_MS);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  return { broadcast, clockOffsetMs, full };
}
