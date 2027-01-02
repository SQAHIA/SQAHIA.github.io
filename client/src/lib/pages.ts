import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export type PageKey = "terms" | "operator" | "guide" | "support" | "staff";
export type PageText = { title: string; body: string; url: string | null };
export const PAGE_KEYS: [PageKey, string][] = [["terms", "利用規約"], ["operator", "運営者情報"], ["guide", "説明"], ["support", "寄付のご案内"], ["staff", "スタッフ募集"]];

export const DEFAULT_PAGES: Record<PageKey, PageText> = {
  terms: { title: "インターネットラジオ利用規約", url: null, body: "1. 本サービスは SQAHIA Digital が運営するインターネットラジオ「S-AIR」です。\n2. 番組の無断転載、再配信、過度な接続など、運営を妨げる行為は禁止します。\n3. お便り・コメントには、他人の個人情報、誹謗中傷、権利を侵害する内容を書かないでください。運営の判断で非公開や削除をすることがあります。\n4. 投稿内容は、番組内やサイトで紹介する場合があります。\n5. 配信は予告なく変更、中断、終了することがあります。\n6. この規約は必要に応じて改定し、本ページで公開します。" },
  operator: { title: "運営者情報", url: null, body: "運営: SQAHIA Digital\nサービス名: S-AIR（SQAHIA DIGITAL Across-the-border Internet Radio）\nお問い合わせ: S-AIRページの「お便り」フォームから送信してください。\nS-AIRはインターネット配信サービスで、放送法に基づく放送局ではありません。" },
  guide: { title: "S-AIRの説明", url: null, body: "「オンエアに参加」を押すと、放送中の番組を聴けます。同時に参加できるのは最大50人です。\n\n利用している外部サービス: GitHub（サイトと音声の保存）、Cloudflare（API）、Internet Archive（一部の音声）、Google Fonts（文字の表示）。表示や再生のために、IPアドレスやブラウザの情報が各サービスに送られます。\nお便りの内容は運営者が確認するために保存します。ブラウザには、聴取者数を数えるための識別子を保存します。" },
  support: { title: "Could you buy our coffee ?", url: null, body: "S-AIRは広告を流さずに運営しています。よければ一杯分の応援をお願いします。聴くのはこれからも無料です。" },
  staff: { title: "S-AIRのスタッフ募集", url: null, body: "番組づくり、配信、デザインなどを一緒にやってみませんか。" },
};

export function usePages() {
  const [pages, setPages] = useState(DEFAULT_PAGES);
  const load = useCallback(async () => {
    try {
      const response = await apiFetch("/api/podcast/pages", { cache: "no-store" });
      if (!response.ok) return;
      const list = (await response.json()) as (PageText & { key: PageKey })[];
      setPages({ ...DEFAULT_PAGES, ...Object.fromEntries(list.map(p => [p.key, p])) } as Record<PageKey, PageText>);
    } catch { /* 取得できないときは初期の文章を表示する */ }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { pages, load };
}
