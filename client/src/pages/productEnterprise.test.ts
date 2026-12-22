/** Verifies that the public product-enterprise pages remain reachable and explicitly distinguish preparations from released products. */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const projectRoot = process.cwd();
const appSource = readFileSync(resolve(projectRoot, "client/src/App.tsx"), "utf8");
const corporateSource = readFileSync(resolve(projectRoot, "client/src/pages/CorporatePage.tsx"), "utf8");
const homeSource = readFileSync(resolve(projectRoot, "client/src/pages/Home.tsx"), "utf8");
const viteConfigSource = readFileSync(resolve(projectRoot, "vite.config.ts"), "utf8");
const indexCssSource = readFileSync(resolve(projectRoot, "client/src/index.css"), "utf8");
const termsSource = readFileSync(resolve(projectRoot, "client/src/content/terms.ts"), "utf8");
const privacySource = readFileSync(resolve(projectRoot, "client/src/content/privacy.ts"), "utf8");
const careersSource = readFileSync(resolve(projectRoot, "client/src/content/careers.ts"), "utf8");

describe("product enterprise page tree", () => {
  it("registers primary product-enterprise routes", () => {
    ["/research", "/qa-security", "/downloads", "/technology-map"].forEach((route) => {
      expect(appSource).toContain(`path="${route}"`);
    });
  });

  it("registers an AI-centered S-AIR route connected to the podcast broadcast API", () => {
    expect(appSource).toContain('path="/s-air" component={SAirPage}');
    expect(corporateSource + homeSource).toContain('href: "/s-air"');
    const sAirSource = readFileSync(resolve(projectRoot, "client/src/pages/SAirPage.tsx"), "utf8");
    const playerSource = readFileSync(resolve(projectRoot, "client/src/components/PodcastPlayer.tsx"), "utf8");
    ["PodcastPlayer", "/api/podcast/broadcast", "AI中心の放送基盤", "S-AIR放送中！"].forEach((term) => {
      expect(sAirSource).toContain(term);
    });
    ["オンエア音声スペクトログラム", "liveStartUnixMs", "clockOffsetMs"].forEach((term) => expect(playerSource).toContain(term));
    expect(sAirSource).not.toContain("SomaFM");
    expect(sAirSource).not.toContain("Groove Salad");
  });

  it("keeps the core products and public-status language in the site", () => {
    ["HeraixOS", "Heraix IGRAC", "Heraklion", "公開準備中", "現在、公開可能なダウンロードはありません"].forEach((term) => {
      expect(corporateSource).toContain(term);
    });
  });

  it("links the homepage to the product and ecosystem records", () => {
    ["HeraixOS Kub", "Heraix IGRAC", "Heraklion", "/technology-map"].forEach((term) => {
      expect(homeSource).toContain(term);
    });
  });

  it("publishes the supplied current company facts without inventing private details", () => {
    ["SQAHIA Digital（スカヒアデジタル）", "日吉来晏", "個人事業主", "静岡県沼津市", "2025年12月25日", "2028年12月25日", "070-（非公開）", "問い合わせ受付時間", "事業開始日"].forEach((term) => {
      expect(corporateSource).toContain(term);
    });
    expect(corporateSource).toContain('value: "非公開"');
  });

  it("keeps the supplied careers catalog clearly in preparation status", () => {
    expect(corporateSource).toContain("careerRoles");
    expect(corporateSource).toContain("20 ROLES / NOT OPEN YET");
    expect(careersSource).toContain("export const careerRoles");
    expect(careersSource.match(/id: \d+/g)?.length).toBe(20);
    ["募集準備中", "将来募集予定", "制度準備中", "Garageメンバー", "ソフトウェアエンジニア", "Project：TBL"].forEach((term) => {
      expect(careersSource).toContain(term);
    });
  });

  it("keeps the revised homepage headline valid and singularly styled", () => {
    expect(homeSource).toContain('新たなエンタメ</span><br />');
    expect(homeSource).toContain('を作り出す');
    expect(homeSource).toContain('text-[clamp(3.45rem,8.3vw,131px)]');
    expect(homeSource).not.toMatch(/style=\{\{[^}]*\}\}\s*style=/);
  });

  it("publishes interim security guidance and clear product-record modules", () => {
    ["暫定セキュリティポリシー", "責任ある開示", "セキュリティに関する連絡を送る", "Heraklion / 研究アーキテクチャ", "HeraixOS Kub / 公開情報", "DOWNLOADSの公開状況を見る"].forEach((term) => {
      expect(corporateSource).toContain(term);
    });
  });

  it("keeps the MateMatika archive and stopped-development log adjacent on research", () => {
    ["Project:MateMatika", "開発中止", "MMka_5_SEP_large_minimal_update.zip", "DEVELOPMENT STOPPED", "RESEARCH ARCHIVE / PROJECT LOGS"].forEach((term) => {
      expect(corporateSource).toContain(term);
    });
  });

  it("includes the approved operational, project, and support page records", () => {
    ["/privacy", "/terms", "/support", "/releases", "/developers", "/press", "/accessibility", "/sitemap", "/projects/languagehaven", "/garage", "/forum/tbl/guidelines", "/news/archive-setup"].forEach((route) => {
      expect(appSource + corporateSource).toContain(route);
    });
  });

  it("documents the Garage system and links the third-party participation form", () => {
    ["GARAGE SYSTEM / THIRD-PARTY GARAGE", "Garage制度", "試す", "作る", "検証する", "撤退する", "サードパーティーガレージへ参加申請する", "https://forms.cloud.microsoft/r/TeYnafGRUr"].forEach((term) => {
      expect(corporateSource).toContain(term);
    });
  });

  it("keeps public preview HMR on the HTTPS WebSocket endpoint", () => {
    expect(viteConfigSource).toContain('protocol: "wss"');
    expect(viteConfigSource).toContain("clientPort: 443");
    expect(viteConfigSource).toContain("strictPort: true");
  });

  it("wraps route changes in a calm, reduced-motion-aware transition", () => {
    expect(appSource).toContain("AnimatePresence");
    expect(appSource).toContain("page-transition-shell");
    expect(appSource).toContain("useReducedMotion");
  });

  it("connects the news overview to an archive and a non-fabricated detail record", () => {
    ["title: \"News Archive\", href: \"/news/archive\"", "title: \"News Archive Setup\", href: \"/news/archive-setup\"", "SITE UPDATE / 2026-08-26"].forEach((term) => {
      expect(corporateSource).toContain(term);
    });
  });

  it("keeps the public inquiry CTA available for privacy and security records", () => {
    ["https://forms.cloud.microsoft/r/TeYnafGRUr", "/privacy", "/qa-security", "/security/reporting", "target=\"_blank\""].forEach((term) => {
      expect(corporateSource).toContain(term);
    });
  });

  it("publishes the SPDE apology and cancellation notice without leaving an active roadmap", () => {
    ["SPDE / CANCELLATION NOTICE", "ユーザーや消費者の皆様にスポンサーの商品であることを隠して体験させる内容", "この部分がステルスマーケティングに該当するため", "SPDEプロジェクトを中止し", "スポンサーの商品であることを隠して体験させる内容を募集・掲載", "news/spde-cancellation"].forEach((term) => {
      expect(corporateSource).toContain(term);
    });
    expect(corporateSource).not.toContain("SPDEは、既存事業とは異なる新しい技術・サービスを研究する、将来の成長領域です。");
    expect(homeSource).not.toContain("SPDEによるデータ収集");
  });

  it("publishes the attached common terms with IGRA-specific provisions", () => {
    ["SQAHIA Digital 共通利用規約", "第5章　IGRAプラットフォーム特則", "第24条（分離可能性）", "制定日：2026年10月10日", "代表者："].forEach((term) => {
      expect(termsSource).toContain(term);
    });
    expect(corporateSource).toContain("commonTermsMarkdown");
    expect(corporateSource).toContain("status: \"CURRENT\"");
    ["日吉来晏", "SQAHIA Digital（スカヒアデジタル）", "https://forms.cloud.microsoft/r/TeYnafGRUr"].forEach((term) => {
      expect(termsSource).toContain(term);
    });
    expect(termsSource).not.toContain("［代表者名を記載］");
  });

  it("publishes the attached full privacy policy", () => {
    ["SQAHIA Digital プライバシーポリシー", "第1条　基本方針", "第8条　個人情報の安全管理", "第14条　お問い合わせ窓口", "制定日：2026年10月10日"].forEach((term) => {
      expect(privacySource).toContain(term);
    });
    expect(corporateSource).toContain("privacyPolicyMarkdown");
    expect(corporateSource).toContain('english: "PRIVACY POLICY"');
    expect(corporateSource).toContain("items: { title: string; bullets: string[] }[]");
    ["日吉来晏", "静岡県沼津市", "https://forms.cloud.microsoft/r/TeYnafGRUr"].forEach((term) => {
      expect(privacySource).toContain(term);
    });
  });

  it("normalizes trailing slashes so /terms/ does not fall back to About", () => {
    expect(corporateSource).toContain('const location = rawLocation.replace(/\\/+$/, "") || "/";');
  });

  it("keeps page and button motion calm and accessible", () => {
    expect(appSource).toContain("transition={reduceMotion ? { duration: 0 } : { duration: 0.32");
    expect(indexCssSource).toContain("button:not(:disabled):active, a[href]:active");
    expect(indexCssSource).toContain(":focus-visible { outline: 2px solid #1748e8");
    expect(indexCssSource).toContain("@media (hover: hover) and (pointer: fine)");
    expect(indexCssSource).toContain(".action-link:hover > svg");
    expect(indexCssSource).toContain("prefers-reduced-motion: reduce");
  });
});
