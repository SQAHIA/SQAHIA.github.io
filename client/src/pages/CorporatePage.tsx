/**
 * SQAHIA Digital / Corporate Page System
 * Directional Spectrum brings the official blue-to-cyan logo into a transparent information system without blurring current facts, future plans, and preparing content.
 */
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  ChevronRight,
  CircleDot,
  FileClock,
  FolderKanban,
  Menu,
  Newspaper,
  Route,
  Send,
  Sparkle,
  UsersRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";
import { privacyPolicyMarkdown } from "@/content/privacy";
import { commonTermsMarkdown } from "@/content/terms";
import { careerRoles } from "@/content/careers";

type Status = "CURRENT" | "FUTURE PLAN" | "PREPARING";
type Child = { title: string; href: string; status: Status; description: string };
type DetailCard = { label: string; title: string; body: string };
type PageData = {
  section: string;
  code: string;
  trail: string;
  title: string;
  english: string;
  status: Status;
  lead: string;
  body: string;
  principles: { label: string; text: string }[];
  note?: string;
  children?: Child[];
  corporateInfo?: { label: string; value: string; detail?: string; future?: boolean }[];
  projectHighlight?: { title: string; english: string; status: string; body: string };
  storyMaker?: { intro: string; members: { name: string; role: string }[]; principles: string[]; expansion: string; storyline: string };
  policyDocument?: { kicker: string; title: string; tag: string; sections: { title: string; summary: string; detail: string }[]; cta?: { href: string; label: string; note: string } };
  termsDocument?: { kicker: string; title: string; tag: string; markdown: string };
  privacyDocument?: { kicker: string; title: string; tag: string; markdown: string };
  architecture?: { title: string; description: string; nodes: { label: string; role: string; detail: string }[] };
  specifications?: { title: string; description: string; groups: { label: string; value: string; note?: string }[]; cta?: { href: string; label: string } };
  garageSystem?: { intro: string; stages: { label: string; english: string; detail: string; bullets: string[] }[]; roles: { label: string; detail: string }[]; outcomes: { label: string; detail: string }[]; cta: { href: string; label: string; note: string } };
  researchRecords?: { title: string; eyebrow: string; status: string; description: string; log: string; archiveHref?: string; archiveLabel?: string }[];
  careers?: boolean;
};

const aboutChildren: Child[] = [
  { title: "Philosophy", href: "/about/philosophy", status: "CURRENT", description: "SQAHIA Digitalが大切にする考え方。" },
  { title: "Mission", href: "/about/mission", status: "FUTURE PLAN", description: "技術と体験に向き合う長期的な使命。" },
  { title: "Vision", href: "/about/vision", status: "FUTURE PLAN", description: "目指す企業像と事業の広がり。" },
  { title: "Company", href: "/about/company", status: "CURRENT", description: "現在の事業形態と公開情報。" },
  { title: "History", href: "/about/history", status: "CURRENT", description: "公開できる活動・計画の記録。" },
  { title: "Organization", href: "/about/organization", status: "FUTURE PLAN", description: "将来の組織構想と部門の役割。" },
];

const businessChildren: Child[] = [
  { title: "Software Development", href: "/business/software", status: "PREPARING", description: "OS、システム、アプリケーションを扱う事業領域。" },
  { title: "AI & Intelligence", href: "/business/ai", status: "FUTURE PLAN", description: "AI・LLM・エージェントを研究する領域。" },
  { title: "Gaming & Entertainment", href: "/business/gaming-entertainment", status: "CURRENT", description: "ゲーム、ストーリー、デジタルコンテンツを扱う領域。" },
  { title: "Digital Platform", href: "/business/digital-platform", status: "FUTURE PLAN", description: "作品と技術を接続するプラットフォーム構想。" },
  { title: "R&D", href: "/business/research-development", status: "PREPARING", description: "次の製品と技術を検証する研究開発。" },
];

const productChildren: Child[] = [
  { title: "HeraixOS", href: "/products/heraixos", status: "PREPARING", description: "SQAHIA Digitalが開発するコンピューティングプラットフォーム。" },
  { title: "Heraix IGRAC", href: "/products/heraix-igrac", status: "FUTURE PLAN", description: "Create / Play / Publishのためのプラットフォーム構想。" },
  { title: "Heraklion", href: "/products/heraklion", status: "FUTURE PLAN", description: "AI / LLM・マルチエージェントの研究開発プロジェクト。" },
];

const technologyChildren: Child[] = [
  { title: "Heraix API", href: "/technology/heraix-api", status: "PREPARING", description: "将来の開発者向け接続基盤。" },
  { title: "Runtime", href: "/technology/runtime", status: "PREPARING", description: "作品とプロダクトを支える実行基盤。" },
  { title: "Platform", href: "/technology/platform", status: "PREPARING", description: "OS、ストア、Studioをつなぐ構成。" },
  { title: "Engineering", href: "/technology/engineering", status: "PREPARING", description: "設計、ビルド、QAを支える開発文化。" },
];

const qaChildren: Child[] = [
  { title: "QA Reports", href: "/qa-security/qa-reports", status: "PREPARING", description: "公開可能な検証記録を整理するページ。" },
  { title: "Security", href: "/qa-security/security", status: "PREPARING", description: "セキュリティ方針と連絡方法の準備。" },
  { title: "Advisories", href: "/qa-security/advisories", status: "PREPARING", description: "将来のセキュリティ告知アーカイブ。" },
];

const projectChildren: Child[] = [
  { title: "Project：TBL Forum", href: "/forum/tbl", status: "CURRENT", description: "多目的ストーリーメーカーの公開記録。" },
  { title: "Project：LanguageHaven", href: "/projects/languagehaven", status: "CURRENT", description: "HeraixOS_Kubを軸にした公開プロジェクト。" },
  { title: "S-AIR", href: "/s-air", status: "CURRENT", description: "インターネットラジオの公開テストフィード。" },
  { title: "Garage制度", href: "/garage", status: "FUTURE PLAN", description: "第三者のアイデアを小さく試し、作品へ育てる参加制度。" },
  { title: "Research", href: "/research", status: "PREPARING", description: "製品につながる研究開発の記録。" },
];

const sitemapChildren: Child[] = [
  { title: "Company & Business", href: "/about", status: "CURRENT", description: "考え方、会社情報、事業構造。" },
  { title: "Products", href: "/products", status: "PREPARING", description: "HeraixOS、Heraix IGRAC、Heraklion。" },
  { title: "Technology & Developers", href: "/technology", status: "PREPARING", description: "API、Runtime、Platform、Engineering。" },
  { title: "Research & QA", href: "/research", status: "PREPARING", description: "研究、品質、セキュリティの記録。" },
  { title: "Downloads & Support", href: "/downloads", status: "PREPARING", description: "配布、リリース、サポートの入口。" },
  { title: "Projects & Forums", href: "/projects", status: "CURRENT", description: "TBL、LanguageHaven、S-AIR、投資家向けフォーラム。" },
  { title: "Policies", href: "/privacy", status: "PREPARING", description: "プライバシー、利用方針、アクセシビリティ。" },
  { title: "Contact", href: "/contact", status: "CURRENT", description: "公式の問い合わせフォーム。" },
];

const contactFormUrl = "https://forms.cloud.microsoft/r/TeYnafGRUr";

const contactChildren: Child[] = [
  { title: "Business", href: "/contact/business", status: "PREPARING", description: "協業・業務に関する窓口。" },
  { title: "Press", href: "/contact/press", status: "PREPARING", description: "取材・メディアに関する窓口。" },
  { title: "Recruitment", href: "/contact/recruitment", status: "PREPARING", description: "採用に関する窓口。" },
  { title: "General", href: "/contact/general", status: "PREPARING", description: "その他のお問い合わせ窓口。" },
];

const pages: Record<string, PageData> = {
  "/about": {
    section: "ABOUT", code: "01", trail: "SQAHIA DIGITAL / ABOUT", title: "考え方から、\n事業を整える。", english: "ABOUT SQAHIA", status: "CURRENT",
    lead: "SQAHIA Digitalは、エンターテイメントを主に行い、ソフトウェアの開発と研究記録の整備に取り組む団体です。",
    body: "ここでは、現在の活動を支える考え方と、法人化後を見据えたエンターテイメントを主軸とする事業構想を分けて公開します。確定していない計画は、将来計画であることを明示します。",
    principles: [{ label: "NOW", text: "現在は個人事業主として活動しています。" }, { label: "ENTERTAINMENT", text: "エンターテイメントを主に行います。" }, { label: "RECORD", text: "ソフトウェア開発と研究記録を整備します。" }], children: aboutChildren,
  },
  "/about/philosophy": {
    section: "ABOUT", code: "01.1", trail: "ABOUT / PHILOSOPHY", title: "デジタルで、\n新しい体験を。", english: "PHILOSOPHY", status: "CURRENT",
    lead: "デジタル技術を、単なる道具ではなく、人が楽しみ、創造し、交流するための基盤として捉えます。",
    body: "技術、情報、表現を切り離すのではなく、面白さのためにそれぞれを結びます。未熟さゆえの好奇心と、無邪気に試す軽やかさを大切にしながら、まだない体験をつくります。",
    principles: [{ label: "PLAY", text: "面白いと思う方向へ、まず試す。" }, { label: "CURIOSITY", text: "未熟さを、学び続ける力にする。" }, { label: "INNOCENCE", text: "無邪気さを、つくる勇気にする。" }],
  },
  "/about/mission": {
    section: "ABOUT", code: "01.2", trail: "ABOUT / MISSION", title: "技術によって、\n可能性を広げる。", english: "MISSION", status: "FUTURE PLAN",
    lead: "将来のSQAHIA Digitalは、技術によってエンターテインメントとデジタル体験の可能性を広げることを使命として構想しています。",
    body: "新しいコンテンツ、新しいソフトウェア、新しい体験、そしてクリエイターが活動できる環境。これらを継続してつくるための技術と事業の土台を、段階的に積み上げます。",
    principles: [{ label: "CREATE", text: "まだない体験を構想する。" }, { label: "ENABLE", text: "表現を可能にする技術をつくる。" }, { label: "SHARE", text: "人と社会へ届ける方法を考える。" }], note: "本ページの使命は、法人化後を含む中長期の事業構想です。",
  },
  "/about/vision": {
    section: "ABOUT", code: "01.3", trail: "ABOUT / VISION", title: "体験と技術を、\n同時に育てる。", english: "VISION", status: "FUTURE PLAN",
    lead: "単なるゲームメーカーでも、単なるソフトウェア会社でもない。デジタルエンターテインメントとテクノロジーを融合する企業像を描いています。",
    body: "Entertainmentが人を楽しませ、Softwareが新しい技術をつくる。現在はこの二つの基盤と研究記録の整備に集中します。",
    principles: [{ label: "ENTERTAINMENT", text: "人と市場につながる体験。" }, { label: "SOFTWARE", text: "体験を成立させる技術資産。" }, { label: "RECORD", text: "検証と判断を公式に残す。" }], note: "この企業像は投資家向け事業計画書に基づく将来構想です。",
  },
  "/about/company": {
    section: "ABOUT", code: "01.4", trail: "ABOUT / COMPANY", title: "現在地を、\n正確に伝える。", english: "COMPANY", status: "CURRENT",
    lead: "SQAHIA Digital（スカヒアデジタル）は、エンターテイメントを主軸にソフトウェア開発と研究記録の整備に取り組む、現在は個人事業主の活動体です。",
    body: "事業開始日は2025年12月25日です。現在の事業形態、代表者、公開所在地などの確定情報と、法人化に向けた将来計画を分けて掲載します。電話番号と受付時間は非公開です。",
    principles: [{ label: "NAME", text: "SQAHIA Digital（スカヒアデジタル）" }, { label: "STATUS", text: "個人事業主（現在）" }, { label: "START", text: "2025年12月25日に事業開始" }], note: "法人化予定日は2028年12月25日です。法人化前のため、法人番号、資本金、登記上の本店所在地などは未確定・未掲載です。",
    corporateInfo: [
      { label: "正式名称", value: "SQAHIA Digital（スカヒアデジタル）", detail: "現在の事業者名" },
      { label: "代表者", value: "日吉来晏", detail: "公開表記：日吉来晏" },
      { label: "現在の事業形態", value: "個人事業主", detail: "現在の公式情報" },
      { label: "所在地", value: "静岡県沼津市", detail: "公開範囲：市まで" },
      { label: "事業開始日", value: "2025年12月25日", detail: "現在の活動開始日" },
      { label: "法人化予定日", value: "2028年12月25日", detail: "法人化に向けた将来計画", future: true },
      { label: "公式連絡先", value: "070-（非公開）", detail: "電話番号の全体は公開していません" },
      { label: "問い合わせ受付時間", value: "非公開", detail: "公式フォームをご利用ください" },
    ],
  },
  "/about/history": {
    section: "ABOUT", code: "01.5", trail: "ABOUT / HISTORY", title: "記録を残し、\n次の判断へ。", english: "HISTORY", status: "CURRENT",
    lead: "SQAHIA Digitalの歩みは、公開できる事実と計画の更新を、時系列で記録していきます。",
    body: "現在公開している記録は、2026年8月15日に策定した事業計画書です。個別のプロジェクト、事業開始、法人化などの節目は、事実が確定した時点で追加します。",
    principles: [{ label: "2025.12.25", text: "SQAHIA Digitalとして事業を開始。" }, { label: "2026.08.15", text: "SQAHIA Digital事業計画書を策定。" }, { label: "NEXT", text: "法人化に向けた計画を公開・更新。" }],
  },
  "/about/organization": {
    section: "ABOUT", code: "01.6", trail: "ABOUT / ORGANIZATION", title: "小さく始め、\n深く編成する。", english: "ORGANIZATION", status: "FUTURE PLAN",
    lead: "将来の創業時組織は、HQ、Entertainment、Softwareの最小構成から始める計画です。",
    body: "HQが事業戦略、財務、採用、契約、外部連携を統括し、EntertainmentとSoftwareが各領域の開発を担います。SPDEは中止され、4年目以降に始動する計画も取り下げました。",
    principles: [{ label: "HQ / 01", text: "経営・事業計画・ブランドを統括。" }, { label: "ENT / 02", text: "デジタルエンターテインメントを担当。" }, { label: "SFT / 01", text: "ソフトウェアと技術開発を担当。" }], note: "人員数・組織構成は、事業計画上の想定であり、現在の体制ではありません。",
  },
  "/business": {
    section: "BUSINESS", code: "02", trail: "SQAHIA DIGITAL / BUSINESS", title: "事業を、\n多層に育てる。", english: "BUSINESS", status: "FUTURE PLAN",
    lead: "SQAHIA Digitalは、ソフトウェア、AI、エンターテインメント、デジタルプラットフォーム、研究開発を接続する事業構想を育てています。",
    body: "自社プロダクトを企画・開発し、創作と技術の両方を積み上げることを目指します。各領域の提供状況は異なるため、公開済みの事実と準備中・将来構想を明確に分けて表示します。",
    principles: [{ label: "PRODUCT", text: "自社の製品と体験をつくる。" }, { label: "INTELLIGENCE", text: "知性の仕組みを研究する。" }, { label: "PLATFORM", text: "技術と作品の循環をつくる。" }], children: businessChildren,
  },
  "/business/entertainment": {
    section: "BUSINESS", code: "02.1", trail: "BUSINESS / ENTERTAINMENT", title: "面白さを、\n体験として届ける。", english: "ENTERTAINMENT", status: "FUTURE PLAN",
    lead: "ゲームとデジタルコンテンツを中心に、ユーザーへ直接価値を届ける事業領域として構想しています。",
    body: "PC、ゲーム機、Webなどを対象とするゲーム開発のほか、映像、音楽、インタラクティブコンテンツ、デジタルアートへの展開を想定します。小さくつくり、素早く試し、可能性を見極めながら育てる開発方式を重視します。",
    principles: [{ label: "GAMES", text: "オリジナル・実験的なゲーム体験。" }, { label: "CONTENT", text: "映像、音楽、インタラクティブ表現。" }, { label: "METHOD", text: "小さく作り、検証し、育てる。" }], projectHighlight: { title: "Project：TBL", english: "PUBLIC PROJECT / 01", status: "公開", body: "Project：TBLは、SQAHIA DigitalのEntertainment領域で公開するプロジェクトです。プロジェクトに関する確定情報は、このページを起点に順次更新します。" }, storyMaker: { intro: "TBLは、ソフトを所持しないプラットフォームとして参加できる、多目的なストーリーメーカーです。四人のベースメンバーを起点に、人物を加え、関係を編み替え、あなたの物語へ育てていきます。", members: [{ name: "カイザー", role: "ベースメンバー / 起点" }, { name: "スピカ", role: "ベースメンバー / 接続" }, { name: "エルシスト", role: "ベースメンバー / 展開" }, { name: "レミリオン", role: "ベースメンバー / 余白" }], principles: ["表現の自由と作品を認め合う", "サードパーティのリミックスを歓迎する", "すべてはSQAHIA Digitalがメイン"], expansion: "四人がいれば、どんな人物を追加しても君の物語にできる。", storyline: "四人のベースメンバー → 追加する人物 → あなたのストーリーライン" }, note: "このページは以前のBusiness分類を残すアーカイブ記録です。現在の事業構造では、Gaming & Entertainmentが正式な入口です。",
  },
  "/business/software": {
    section: "BUSINESS", code: "02.2", trail: "BUSINESS / SOFTWARE", title: "体験を支える、\n技術そのものを。", english: "SOFTWARE", status: "FUTURE PLAN",
    lead: "将来のSoftware Divisionは、製品体験を成立させる技術と、独自のソフトウェア資産をつくる領域です。",
    body: "ソフトウェア、開発ツール、システムソフトウェア、API、開発支援技術、自社サービスの技術基盤を、事業と連動しながら育てることを想定しています。",
    principles: [{ label: "PRODUCT", text: "自社で提供できるソフトウェア。" }, { label: "TOOLING", text: "開発を支えるツールと仕組み。" }, { label: "PLATFORM", text: "将来のサービスを支える技術基盤。" }], note: "このページは以前のBusiness分類を残すアーカイブ記録です。現在の事業構造では、Software Developmentが正式な入口です。",
  },
  "/business/hardware-entertainment": {
    section: "BUSINESS", code: "02.3", trail: "BUSINESS / HARDWARE ENTERTAINMENT", title: "触れる体験の、\n可能性を探る。", english: "HARDWARE ENTERTAINMENT", status: "PREPARING",
    lead: "ハードウェアとデジタルコンテンツの接点を探る研究・企画領域です。",
    body: "現時点では、具体的な製品、提供時期、開発体制は未定です。将来的に、インタラクション、デバイス、空間体験など、ソフトウェアだけでは完結しない体験の可能性を検討します。",
    principles: [{ label: "SCOPE", text: "デバイスと体験の関係を研究。" }, { label: "STATUS", text: "具体的な製品・計画は未公表。" }, { label: "UPDATE", text: "検討が進み次第、公式情報を更新。" }], projectHighlight: { title: "Project：LanguageHaven", english: "PUBLIC PROJECT / HARDWARE ENTERTAINMENT", status: "公開", body: "Project：LanguageHavenは、HeraixOS_Kubを軸に進めるHardware Entertainmentの公開プロジェクトです。協力はHeraix Computer Science Department（仮）。詳細な仕様・提供時期・開発体制は、確定した情報から順次更新します。" }, note: "このページは以前のBusiness分類を残すアーカイブ記録です。Project：LanguageHavenの公式記録はProjectsからも確認できます。",
  },
  "/business/spde": {
    section: "BUSINESS", code: "02.4", trail: "BUSINESS / SPDE", title: "SPDEを、\n終了した記録として残す。", english: "SPDE / CANCELLATION NOTICE", status: "CURRENT",
    lead: "SPDEを行う際、ユーザーや消費者の皆様にスポンサーの商品であることを隠して体験させる内容を含めました。この部分がステルスマーケティングに該当するため、問題となりました。広告・宣伝であることの表示も不十分でした。",
    body: "関係者、スポンサー、ユーザー、消費者の皆様にご迷惑とご不信を招いたことをお詫びします。スポンサーの商品であることを隠して体験させる内容を募集・掲載したことは、広告であることを明示して公正に伝えるべきだった私たちの責任を欠くものでした。問題を重く受け止め、SPDEプロジェクトを中止し、関連する募集、宣伝、将来計画の掲載を停止しました。",
    principles: [{ label: "CAUSE", text: "スポンサー商品を隠して体験させる内容を募集。" }, { label: "DECISION", text: "SPDEプロジェクトと関連掲載を中止。" }, { label: "PREVENTION", text: "広告・協賛・提供・意見を掲載前に区別。" }], note: "今後は掲載前にスポンサー関係と広告表示を確認し、表示ルールと承認手順を整備します。事実関係や対応に変更がある場合は、公式サイトで更新します。",
  },
  "/products": {
    section: "PRODUCTS", code: "03", trail: "SQAHIA DIGITAL / PRODUCTS", title: "つくっているものを、\n正確に伝える。", english: "PRODUCTS", status: "PREPARING",
    lead: "HeraixOS、Heraix IGRAC、Heraklionを中心に、自社プロダクトと研究プロジェクトの公式情報を整理します。",
    body: "製品のダウンロード、対応環境、技術仕様、リリース情報は、公開条件が整ったものから掲載します。現時点で未確定の内容は、構想または準備中として明示します。",
    principles: [{ label: "HERAIXOS", text: "コンピューティングプラットフォーム。" }, { label: "IGRAC", text: "創作と遊びをつなぐ構想。" }, { label: "HERAKLION", text: "AI / LLMの研究開発。" }], children: productChildren,
  },
  "/products/heraixos": { section: "PRODUCTS", code: "03.1", trail: "PRODUCTS / HERAIXOS", title: "HeraixOS\nPlatform", english: "HERAIXOS", status: "PREPARING", lead: "HeraixOSは、SQAHIA Digitalが開発するコンピューティングプラットフォームです。", body: "HeraixOS Kubを含むEdition、Runtime、Store、Studioに関する情報は、公開条件と技術資料が整ったものからこのページで案内します。現時点ではダウンロード、対応環境、リリース情報は準備中です。", principles: [{ label: "KUB", text: "HeraixOS Kubの情報を準備。" }, { label: "PLATFORM", text: "Runtime・Store・Studioを構想。" }, { label: "DOCUMENTS", text: "技術資料は公開準備中。" }], specifications: { title: "HeraixOS Kub / 公開情報", description: "HeraixOS Kubは、HeraixOSのEditionとして準備しているコンピューティングプラットフォームです。実際のリリース前に、対応環境、インストール方法、整合性情報をこのページとDownloadsで正式に更新します。", groups: [{ label: "提供形態", value: "HeraixOSのEditionとして準備中", note: "配布形式・ライセンスは未確定です。" }, { label: "対応アーキテクチャ", value: "未公開", note: "CPUアーキテクチャ、起動方式は正式公開前に明示します。" }, { label: "対応ハードウェア", value: "未公開", note: "互換性マトリクスを公開予定です。" }, { label: "インストールイメージ", value: "準備中", note: "ISOなどの配布形式、サイズ、署名情報は未発表です。" }, { label: "Runtime / Store / Studio", value: "構想・設計段階", note: "利用可能な機能や提供時期は未確定です。" }, { label: "リリース情報", value: "未採番", note: "バージョン、Release Notes、SHA-256は公開時に掲載します。" }], cta: { href: "/downloads", label: "DOWNLOADSの公開状況を見る" } } },
  "/products/heraix-igrac": { section: "PRODUCTS", code: "03.2", trail: "PRODUCTS / HERAIX IGRAC", title: "Create. Play.\nPublish.", english: "HERAIX IGRAC", status: "FUTURE PLAN", lead: "Heraix IGRACは、ゲームとデジタルコンテンツをCreate / Play / Publishするためのプラットフォーム構想です。", body: "作品をつくる人、遊ぶ人、公開する人の接点を整え、創作が継続するための仕組みを研究します。仕様、利用方法、提供時期は確定していません。", principles: [{ label: "CREATE", text: "つくるための環境を構想。" }, { label: "PLAY", text: "遊びと表現をつなぐ。" }, { label: "PUBLISH", text: "公開と継続の仕組みを研究。" }] },
  "/products/heraklion": { section: "PRODUCTS", code: "03.3", trail: "PRODUCTS / HERAKLION", title: "Heraklion\nIntelligence", english: "HERAKLION", status: "FUTURE PLAN", lead: "Heraklionは、AI / LLMとマルチエージェントの可能性を探る研究開発プロジェクトです。", body: "HQ、Planner、Executor、Reviewerのような役割が循環する知性の構造を研究します。一般提供するAIサービス、API、モデル仕様は現在公開していません。", principles: [{ label: "HQ", text: "全体の目的と判断を整える。" }, { label: "AGENTS", text: "役割を持つ知性の循環を研究。" }, { label: "RESEARCH", text: "公開可能な成果を段階的に記録。" }], architecture: { title: "Heraklion / 研究アーキテクチャ", description: "これは、目的・計画・実行・検証を役割として分け、知性が循環する可能性を示す概念図です。実装済みのサービス構成、提供中のAPI、利用可能なモデルを表すものではありません。", nodes: [{ label: "INPUT", role: "Context", detail: "課題、創作の条件、参照する情報を受け取る。" }, { label: "HQ", role: "Direction", detail: "目的、制約、優先順位を整える。" }, { label: "PLANNER", role: "Plan", detail: "目的を作業単位と検証条件へ分解する。" }, { label: "EXECUTOR", role: "Act", detail: "生成、調査、ツール実行などの行為を担う。" }, { label: "REVIEWER", role: "Inspect", detail: "結果を確認し、次の計画へフィードバックする。" }] } },
  "/technology": {
    section: "TECHNOLOGY", code: "04", trail: "SQAHIA DIGITAL / TECHNOLOGY", title: "技術を、\n未来の資産にする。", english: "TECHNOLOGY", status: "FUTURE PLAN",
    lead: "技術を単発の制作に消費せず、継続して事業を支える資産として育てる構想です。",
    body: "将来の技術活動は、ソフトウェア、開発支援、API、研究を横断します。公開する技術情報、開発者向け資料、研究成果は、事実と公開条件が整ったものから掲載します。",
    principles: [{ label: "BUILD", text: "体験を成立させる技術をつくる。" }, { label: "LEARN", text: "研究と検証を通じて学ぶ。" }, { label: "COMPOUND", text: "技術資産を次の価値へつなぐ。" }], children: technologyChildren,
  },
  "/technology/heraix-api": { section: "TECHNOLOGY", code: "04.1", trail: "TECHNOLOGY / HERAIX API", title: "Heraix API\nInterface", english: "HERAIX API", status: "PREPARING", lead: "Heraix APIは、将来のプロダクトと外部開発者を接続するための技術基盤です。", body: "現在、一般公開中のAPI、SDK、開発者ポータルはありません。公開を行う際は、仕様、認証、変更履歴、サポート範囲を公式に案内します。", principles: [{ label: "INTERFACE", text: "プロダクトを接続する設計。" }, { label: "DOCUMENTATION", text: "公式資料を準備予定。" }, { label: "CHANGELOG", text: "公開時に変更管理を開始。" }] },
  "/technology/runtime": { section: "TECHNOLOGY", code: "04.2", trail: "TECHNOLOGY / RUNTIME", title: "Runtime\nFoundation", english: "RUNTIME", status: "PREPARING", lead: "Runtimeは、プロダクトと作品を動かすための実行基盤に関する研究領域です。", body: "IGR Runtime、NativeBridge、Package Systemなどを含む技術構成は、公開条件が整った内容から記録します。現時点で仕様や利用条件は公開していません。", principles: [{ label: "EXECUTE", text: "作品を動かす実行環境。" }, { label: "BRIDGE", text: "異なる技術を接続する構想。" }, { label: "PACKAGE", text: "配布と更新の仕組みを研究。" }] },
  "/technology/platform": { section: "TECHNOLOGY", code: "04.3", trail: "TECHNOLOGY / PLATFORM", title: "Platform\nSystem", english: "PLATFORM", status: "PREPARING", lead: "OS、Store、Studio、Runtimeをつなぐプラットフォーム構成を研究します。", body: "HeraixOSを核として、制作・配布・実行の各段階がつながる構成を目指します。実装状況、利用可能な機能、提供時期は準備中です。", principles: [{ label: "OS", text: "コンピューティング環境の基盤。" }, { label: "STUDIO", text: "制作を支える場を構想。" }, { label: "STORE", text: "公開と配布の接点を設計。" }] },
  "/technology/engineering": { section: "TECHNOLOGY", code: "04.4", trail: "TECHNOLOGY / ENGINEERING", title: "How We\nBuild", english: "ENGINEERING", status: "PREPARING", lead: "SQAHIA Digitalは、つくるだけでなく、検証し、改善し、記録する開発文化を目指します。", body: "C / C++、CMake、Ninja、SDL3、Dear ImGui、Wayland、Limineなどの技術は、採用・公開が確定したものから扱います。現時点での技術スタックを断定するものではありません。", principles: [{ label: "BUILD", text: "目的から実装を組み立てる。" }, { label: "TEST", text: "品質は検証によってつくる。" }, { label: "IMPROVE", text: "記録を次の改善につなぐ。" }] },
  "/business/ai": { section: "BUSINESS", code: "02.2", trail: "BUSINESS / AI & INTELLIGENCE", title: "知性を、\nつくる側へ。", english: "AI & INTELLIGENCE", status: "FUTURE PLAN", lead: "AI、LLM、AIエージェントを、自社の創作と技術を支える研究領域として育てます。", body: "Heraklionを含む研究開発を通じて、計画、実行、検証が協働する知性の構造を探ります。現時点で一般提供するAIサービスはありません。", principles: [{ label: "LLM", text: "言語モデルの可能性を研究。" }, { label: "AGENTS", text: "役割を持つ知性の連携。" }, { label: "HERAKLION", text: "研究開発プロジェクト。" }] },
  "/business/gaming-entertainment": { section: "BUSINESS", code: "02.3", trail: "BUSINESS / GAMING & ENTERTAINMENT", title: "遊びを、\nエコシステムに。", english: "GAMING & ENTERTAINMENT", status: "CURRENT", lead: "Project：TBLとHeraix IGRAC構想を起点に、参加者が想像と表現を広げられる体験をつくります。", body: "ゲーム、ストーリーメーカー、デジタルコンテンツを通じて、つくること・遊ぶこと・公開することがつながる場を研究します。提供形態や具体的なプロダクト仕様は、確定したものから公開します。", principles: [{ label: "TBL", text: "公開中のストーリーメーカー構想。" }, { label: "IGRAC", text: "Create / Play / Publishを研究。" }, { label: "CONTENT", text: "表現と参加をつなぐ。" }], projectHighlight: { title: "Project：TBL", english: "PUBLIC PROJECT / 01", status: "公開", body: "Project：TBLは、SQAHIA Digitalの公開プロジェクトです。詳細なストーリー・メンバー・公開記録はTBL Forumで順次更新します。" } },
  "/business/digital-platform": { section: "BUSINESS", code: "02.4", trail: "BUSINESS / DIGITAL PLATFORM", title: "技術と作品を、\nつなぐ場へ。", english: "DIGITAL PLATFORM", status: "FUTURE PLAN", lead: "プロダクト、コミュニティー、Runtime、Storeを接続するデジタルプラットフォームを構想しています。", body: "自社の技術と創作が循環し、利用者やクリエイターが参加できるための基盤を段階的に研究します。具体的なサービス仕様は未確定です。", principles: [{ label: "CONNECT", text: "作品と技術を接続。" }, { label: "COMMUNITY", text: "参加と創作の場を研究。" }, { label: "SCALE", text: "継続可能な基盤を設計。" }] },
  "/business/research-development": { section: "BUSINESS", code: "02.5", trail: "BUSINESS / R&D", title: "研究を、\n次の製品へ。", english: "RESEARCH & DEVELOPMENT", status: "PREPARING", lead: "研究開発は、まだない技術と体験の可能性を試し、次のプロダクトへつなげる領域です。", body: "HeraixOS、Heraix IGRAC、Heraklion、ClassicDOSなどの構想・実験を、公開可能な事実と将来計画に分けながら記録します。", principles: [{ label: "QUESTION", text: "次の問いを見つける。" }, { label: "PROTOTYPE", text: "小さく試し、学びを残す。" }, { label: "ARCHIVE", text: "実験の歴史を記録する。" }] },
  "/research": { section: "RESEARCH", code: "05", trail: "SQAHIA DIGITAL / RESEARCH", title: "研究から、\n新しい基盤を。", english: "RESEARCH & DEVELOPMENT", status: "PREPARING", lead: "SQAHIA Digitalの研究開発プロジェクトと、公開可能な検証記録を整理するページです。", body: "HeraixOS、Heraix IGRAC、Heraklion、ClassicDOSなどのテーマは、それぞれ公開状況が異なります。Active、Experimental、Archivedの記録方式は準備中です。", principles: [{ label: "ACTIVE", text: "進行中のテーマを準備中表示。" }, { label: "EXPERIMENTAL", text: "試作・検証の記録を整備。" }, { label: "ARCHIVED", text: "過去の挑戦も技術史として残す。" }], researchRecords: [{ title: "Project:MateMatika", eyebrow: "PROJECT ARCHIVE / MMka", status: "ARCHIVE", description: "MMkaの開発資料を、研究アーカイブとして保存しています。現在の提供や開発継続を示すものではありません。", log: "開発中止", archiveHref: "https://github.com/SQAHIA/SQAHIA.github.io/raw/refs/heads/main/MMka_5_SEP_large_minimal_update.zip", archiveLabel: "MMkaアーカイブをダウンロード" }, { title: "開発中止", eyebrow: "DEVELOPMENT LOG", status: "LOG", description: "Project:MateMatikaに関する開発は中止されました。今後の再開、後継計画、公開時期は未定です。", log: "DEVELOPMENT STOPPED" }] },
  "/qa-security": { section: "QA & SECURITY", code: "06", trail: "SQAHIA DIGITAL / QA & SECURITY", title: "品質は、\nつくるもの。", english: "QA & SECURITY", status: "PREPARING", lead: "SQAHIA Digitalは、品質を前提ではなく、設計・検証・記録によって育てるものとして扱います。", body: "QA Reports、Inspection Reports、Release Notes、Known Issues、Security Advisoriesなどの公開方式を整備します。現時点で公開可能な報告書やセキュリティ告知はありません。", principles: [{ label: "QA", text: "検証可能な品質を設計。" }, { label: "SECURITY", text: "方針と連絡経路を準備。" }, { label: "RECORD", text: "公開できる事実を記録。" }], policyDocument: { kicker: "INTERIM SECURITY POLICY", title: "暫定セキュリティポリシー", tag: "INTERIM / 2026", sections: [{ title: "適用範囲", summary: "暫定ポリシー", detail: "本概要は、SQAHIA Digitalの公開サイト、公開準備中のプロダクト情報、関連するデジタル資産の安全な取り扱いに関する暫定的な指針です。正式な製品サポート範囲や保証を定めるものではありません。" }, { title: "脆弱性の報告", summary: "責任ある開示", detail: "安全上の問題を見つけた場合は、再現手順、影響範囲、確認した環境を添えてお問い合わせフォームからご連絡ください。対応前の公開拡散や、データへの不正アクセスを伴う検証はお控えください。" }, { title: "情報の取り扱い", summary: "最小限の共有", detail: "お問い合わせには、パスワード、アクセストークン、個人情報、第三者の機密情報を記載しないでください。受付内容は、問題の確認と対応方針の検討に必要な範囲で扱います。" }, { title: "公開と更新", summary: "準備中", detail: "Supported Versions、対応目標時間、Security Advisories、公開鍵や署名情報は、製品と運用体制が整った段階で正式に案内します。" }], cta: { href: contactFormUrl, label: "セキュリティに関する連絡を送る", note: "Microsoft Formsが新しいタブで開きます。緊急性の高い場合でも、機密情報や認証情報は送信しないでください。" } }, children: qaChildren, note: "本セキュリティポリシーは暫定版です。製品の一般提供開始前に、対象範囲・報告方法・対応方針を改訂します。" },
  "/qa-security/qa-reports": { section: "QA & SECURITY", code: "06.1", trail: "QA & SECURITY / QA REPORTS", title: "QA\nReports", english: "QA REPORTS", status: "PREPARING", lead: "公開可能な品質保証・検証記録を掲載するページです。", body: "Build Information、Compatibility Matrix、Inspection Reportsなどを、公開条件が整ったものから掲載します。現時点で公開可能なレポートはありません。", principles: [{ label: "BUILD", text: "ビルド情報を記録。" }, { label: "TEST", text: "検証記録を整理。" }, { label: "COMPATIBILITY", text: "対応状況を公開予定。" }] },
  "/qa-security/security": { section: "QA & SECURITY", code: "06.2", trail: "QA & SECURITY / SECURITY", title: "Security\nPolicy", english: "SECURITY", status: "PREPARING", lead: "セキュリティ方針と脆弱性報告の受付方法を整備するページです。", body: "Supported Versions、Vulnerability Disclosure、Security Teamへの連絡方法は、体制と公開条件が整った時点で公式に案内します。", principles: [{ label: "POLICY", text: "方針を準備中。" }, { label: "DISCLOSURE", text: "報告方法を整備予定。" }, { label: "ADVISORIES", text: "将来の告知を記録。" }] },
  "/qa-security/advisories": { section: "QA & SECURITY", code: "06.3", trail: "QA & SECURITY / ADVISORIES", title: "Security\nAdvisories", english: "SECURITY ADVISORIES", status: "PREPARING", lead: "将来のセキュリティ告知アーカイブです。", body: "現在、公開中のセキュリティアドバイザリーはありません。製品と体制の公開状況に応じて、正確な告知と対応情報を掲載します。", principles: [{ label: "CURRENT", text: "公開中の告知はありません。" }, { label: "ARCHIVE", text: "告知履歴を残す。" }, { label: "RESPONSE", text: "対応情報を明確にする。" }] },
  "/privacy": { section: "LEGAL", code: "09.1", trail: "SQAHIA DIGITAL / PRIVACY", title: "個人情報を、\n慎重に扱う。", english: "PRIVACY POLICY", status: "CURRENT", lead: "SQAHIA Digitalが取り扱う個人情報の範囲、利用目的、安全管理、本人請求の窓口を定める公開ポリシーです。", body: "本ポリシーは、ウェブサイト、ソフトウェア、デジタルコンテンツその他のサービスにおける個人情報の取扱いを説明します。実際のサービス提供状況に応じて、必要な範囲で更新します。", principles: [{ label: "SCOPE", text: "個人情報の取扱いを明示。" }, { label: "PURPOSE", text: "取得・利用目的を説明。" }, { label: "CONTACT", text: "本人請求の窓口を案内。" }], privacyDocument: { kicker: "PRIVACY POLICY / PERSONAL INFORMATION", title: "SQAHIA Digital プライバシーポリシー", tag: "EFFECTIVE / 2026.10.10", markdown: privacyPolicyMarkdown }, note: "本ポリシーは公開時点の文書です。法令、サービス内容、委託先、連絡先などの変更に応じて更新します。公開前に専門家確認を推奨します。" },
  "/terms": { section: "LEGAL", code: "09.2", trail: "SQAHIA DIGITAL / TERMS", title: "利用の前提を、\n明確にする。", english: "TERMS OF USE", status: "CURRENT", lead: "SQAHIA Digitalの共通利用規約です。IGRAプラットフォームに関する特則を含みます。", body: "本規約は、ウェブサイト、ソフトウェア、ゲーム、ゲームハードウェア、デジタルコンテンツ、オンラインサービスその他の製品・サービスに適用されます。未提供の製品や機能を、提供済みであることを示すものではありません。", principles: [{ label: "SCOPE", text: "事業全体の共通規定。" }, { label: "IGRA", text: "ゲームプラットフォーム特則。" }, { label: "UPDATE", text: "制定日・変更履歴を明示。" }], termsDocument: { kicker: "COMMON TERMS / IGRA PLATFORM", title: "SQAHIA Digital 共通利用規約", tag: "EFFECTIVE / 2026.10.10", markdown: commonTermsMarkdown }, note: "本規約は公開時点の文書です。サービスごとの個別条件、製品ライセンス、販売条件がある場合は、それらも併せて確認してください。法令・事業実態との適合については、公開前に専門家確認を推奨します。" },
  "/security/reporting": { section: "QA & SECURITY", code: "06.4", trail: "QA & SECURITY / SECURITY REPORTING", title: "安全上の問題を、\n正しく伝える。", english: "SECURITY REPORTING", status: "PREPARING", lead: "安全上の問題を見つけた場合の、暫定的な報告ガイドです。", body: "現時点で一般提供中の製品は限られているため、正式な脆弱性報告制度は準備中です。問題の可能性に気づいた場合は、影響を広げず、必要最小限の情報を公式フォームから共有してください。", principles: [{ label: "DESCRIBE", text: "再現手順と影響範囲を伝える。" }, { label: "PROTECT", text: "不正アクセスや公開拡散を行わない。" }, { label: "CONTACT", text: "公式フォームを利用する。" }], policyDocument: { kicker: "RESPONSIBLE DISCLOSURE / INTERIM", title: "セキュリティ報告ガイド", tag: "PREPARING", sections: [{ title: "報告に含める内容", summary: "再現可能性", detail: "対象URLまたは製品名、確認日時、再現手順、期待される結果、実際の結果、影響範囲を分かる範囲で共有してください。" }, { title: "避けてほしい行為", summary: "安全な検証", detail: "データの取得・改変・破壊、他者アカウントへのアクセス、サービス妨害、脆弱性の一般公開を伴う検証は行わないでください。" }, { title: "受付後の扱い", summary: "確認準備中", detail: "受付内容は、問題の確認と対応方針の検討に使用します。対応目標時間、報奨、公開方法は体制整備後に正式化します。" }], cta: { href: contactFormUrl, label: "セキュリティ報告を送る", note: "Microsoft Formsが新しいタブで開きます。パスワード、トークン、個人情報などの機密情報は送信しないでください。" } }, note: "緊急対応用の専用窓口は現在準備中です。報告制度の正式化後に更新します。" },
  "/support": { section: "SUPPORT", code: "10.1", trail: "SQAHIA DIGITAL / SUPPORT", title: "困ったときに、\n正しい入口へ。", english: "SUPPORT", status: "PREPARING", lead: "製品公開前のサポート案内と、将来のサポート体制に関する準備ページです。", body: "HeraixOS Kubなどの一般提供開始後は、対応環境、インストール前の確認、既知の制限、問い合わせ方法、リリースノートをこのページから案内します。現時点では製品サポートの受付・保証範囲は未確定です。", principles: [{ label: "CHECK", text: "公開状況と既知の制限を確認。" }, { label: "GUIDE", text: "手順は製品別に整備。" }, { label: "CONTACT", text: "必要な情報を添えて連絡。" }], note: "一般提供中のHeraixOS Kubサポート、専用サポート窓口、対応目標時間は準備中です。" },
  "/releases": { section: "RELEASES", code: "10.2", trail: "SQAHIA DIGITAL / RELEASES", title: "変更を、\n公式の記録へ。", english: "RELEASE NOTES", status: "PREPARING", lead: "製品、研究、プラットフォームの更新を記録する公式リリースノートの入口です。", body: "HeraixOS Kub、Heraix IGRAC、Heraklionなどの更新が公開可能になった時点で、バージョン、公開日、変更点、既知の問題、整合性情報を記録します。現在、公開済みのリリースはありません。", principles: [{ label: "VERSION", text: "版と公開日を記録。" }, { label: "CHANGELOG", text: "変更点を正確に知らせる。" }, { label: "KNOWN ISSUES", text: "既知の制限を明示する。" }] },
  "/developers": { section: "DEVELOPERS", code: "10.3", trail: "SQAHIA DIGITAL / DEVELOPERS", title: "つくる人のための、\n技術の入口。", english: "DEVELOPERS", status: "PREPARING", lead: "Heraix API、Runtime、SDK、技術資料を将来的に集約する開発者向け入口です。", body: "現在、一般公開中のSDK、APIキー、開発者ポータルはありません。公開開始時には、Getting Started、API Reference、Runtime Docs、SDK、Changelogを製品別に整備します。", principles: [{ label: "API", text: "外部との接続を準備。" }, { label: "RUNTIME", text: "実行基盤の資料を準備。" }, { label: "DOCS", text: "開発者向け記録を整える。" }], note: "将来のAPI提供可否、認証方式、利用条件は未確定です。" },
  "/research/heraklion": { section: "RESEARCH", code: "05.1", trail: "RESEARCH / HERAKLION", title: "知性の循環を、\n研究記録として。", english: "HERAKLION RESEARCH NOTES", status: "PREPARING", lead: "Heraklionの目的、アーキテクチャ、研究上の限界を記録するためのページです。", body: "Heraklionは、目的・計画・実行・検証の役割を分けた知性の循環を研究する構想です。実装済みのAIサービス、モデルの性能、一般公開のAPIを示すものではありません。", principles: [{ label: "PURPOSE", text: "役割分担の可能性を探る。" }, { label: "LIMITS", text: "研究と提供を混同しない。" }, { label: "LOG", text: "公開可能な更新を記録する。" }], note: "研究ログ、実験結果、モデル評価は公開条件が整った内容から追加します。" },
  "/products/heraixos/kub": { section: "PRODUCTS", code: "03.1.1", trail: "PRODUCTS / HERAIXOS / KUB", title: "HeraixOS Kub\nRecord", english: "HERAIXOS KUB", status: "PREPARING", lead: "HeraixOS Kubに関する公式情報を、仕様・対応環境・配布状況ごとに整理する詳細ページです。", body: "HeraixOS Kubは、HeraixOSのEditionとして準備中です。現在、CPUアーキテクチャ、起動方式、対応ハードウェア、配布形式、ライセンス、バージョン番号は正式公開前のため未確定です。", principles: [{ label: "EDITION", text: "HeraixOSのEditionとして準備。" }, { label: "COMPATIBILITY", text: "対応環境は未公開。" }, { label: "RELEASE", text: "配布情報は未採番。" }], specifications: { title: "Kub / 詳細な公開状態", description: "公式リリースの前に、対象環境、インストール方法、整合性確認、既知の制限をこのページとDownloadsで更新します。現在の表記は、公開準備中であることを示すものです。", groups: [{ label: "CPUアーキテクチャ", value: "未公開" }, { label: "起動方式", value: "未公開" }, { label: "対応ハードウェア", value: "未公開" }, { label: "配布形式", value: "準備中" }, { label: "ライセンス", value: "未確定" }, { label: "リリース番号", value: "未採番" }], cta: { href: "/downloads/heraixos-kub", label: "KubのDownloads状況を見る" } }, note: "実際のダウンロード、署名、ハッシュ、インストール手順は、正式公開前には提供しません。" },
  "/downloads/heraixos-kub": { section: "DOWNLOADS", code: "07.1", trail: "DOWNLOADS / HERAIXOS KUB", title: "Kub\nDownloads", english: "HERAIXOS KUB DOWNLOADS", status: "PREPARING", lead: "HeraixOS Kubの配布・整合性情報を掲載するための製品別Downloadsページです。", body: "現時点で、ダウンロード可能なISO、アーカイブ、署名、SHA-256、システム要件、インストールガイドは公開していません。公式リリース時には、最新版と過去版、整合性確認、既知の制限をこのページに掲載します。", principles: [{ label: "LATEST", text: "公開リリースはありません。" }, { label: "INTEGRITY", text: "署名・ハッシュは公開時に掲載。" }, { label: "INSTALL", text: "手順は公開時に案内。" }] },
  "/projects/languagehaven": { section: "PROJECTS", code: "11.1", trail: "PROJECTS / LANGUAGEHAVEN", title: "Project：\nLanguageHaven", english: "LANGUAGEHAVEN", status: "CURRENT", lead: "Project：LanguageHavenは、HeraixOS_Kubを軸に進めるHardware Entertainmentの公開プロジェクトです。", body: "協力先はHeraix Computer Science Department（仮）です。プロジェクトの詳細な仕様、提供時期、開発体制、対応環境は確定していないため、公開可能な情報から順次記録します。", principles: [{ label: "KUB", text: "HeraixOS_Kubとの接続。" }, { label: "COOPERATION", text: "協力先は仮称として掲載。" }, { label: "RECORD", text: "確定した情報から更新。" }], note: "協力先の正式名称・関係・公開範囲は未確定です。" },
  "/forum/tbl/guidelines": { section: "TBL FORUM", code: "F.01", trail: "PROJECT：TBL / GUIDELINES", title: "物語をつくるための、\n共通の前提。", english: "TBL PARTICIPATION GUIDELINES", status: "PREPARING", lead: "Project：TBLへ参加・投稿・リミックスするための正式ガイドラインを整備するページです。", body: "TBLの三原則を尊重しつつ、作品・キャラクター・投稿の扱い、クレジット、権利、参加資格、年齢条件、禁止事項を明確にする必要があります。これらの正式な条件は現在準備中です。", principles: [{ label: "RESPECT", text: "表現と作品を尊重する。" }, { label: "REMIX", text: "条件が整ったリミックスを歓迎。" }, { label: "RULES", text: "正式な投稿ルールを準備中。" }], note: "TBLの投稿・キャラクター追加・リミックスの正式な受付は、参加条件と権利方針が確定してから開始します。" },
  "/forum/tbl/characters": { section: "TBL FORUM", code: "F.02", trail: "PROJECT：TBL / CHARACTERS", title: "登場人物を、\n物語の索引へ。", english: "TBL CHARACTER INDEX", status: "PREPARING", lead: "TBLのベースメンバーと、将来の登場人物を整理するキャラクター索引です。", body: "カイザー、スピカ、エルシスト、レミリオンをベースメンバーとして公開しています。人物の詳細プロフィール、関係、登場記録、投稿されたキャラクターの扱いは、ガイドライン確定後に更新します。", principles: [{ label: "BASE / 04", text: "四人のベースメンバー。" }, { label: "RELATION", text: "関係性を記録する。" }, { label: "ARCHIVE", text: "登場記録を整理する。" }] },
  "/press": { section: "PRESS", code: "12.1", trail: "SQAHIA DIGITAL / PRESS", title: "伝えるための、\n正しい素材。", english: "PRESS KIT", status: "PREPARING", lead: "メディア、協業先、紹介記事向けの公式情報・素材を整理するプレスキットの入口です。", body: "会社概要、ロゴ、プロダクト概要、公開可能な画像、掲載時の表記、取材窓口を整備します。現在、ダウンロード可能な公式素材と利用条件は準備中です。", principles: [{ label: "BRAND", text: "公式ロゴと表記を案内。" }, { label: "FACTS", text: "公開済み事実を整理。" }, { label: "CONTACT", text: "取材窓口へ接続。" }], note: "ロゴ・画像の利用条件は、正式なプレスキット公開時に明示します。" },
  "/careers/faq": { section: "CAREERS", code: "13.1", trail: "CAREERS / FAQ", title: "一緒につくる前に、\n知ってほしいこと。", english: "CAREERS FAQ", status: "PREPARING", lead: "募集開始前に、SQAHIA Digitalの採用方針と参加までの考え方を案内するFAQページです。", body: "公開中の募集職種・雇用条件・働き方・選考基準はありません。募集開始後に、役割、作品提出の扱い、面談、個人情報の取り扱いを公式情報として追加します。", principles: [{ label: "TIMING", text: "募集開始時に更新。" }, { label: "PORTFOLIO", text: "提出方法を準備中。" }, { label: "PROCESS", text: "選考の流れを明確にする。" }] },
  "/accessibility": { section: "ACCESSIBILITY", code: "14.1", trail: "SQAHIA DIGITAL / ACCESSIBILITY", title: "誰にとっても、\n読める場所へ。", english: "ACCESSIBILITY", status: "PREPARING", lead: "SQAHIA Digitalは、情報が読みやすく、操作しやすいサイトを目指して改善を続けます。", body: "キーボード操作、見出し構造、コントラスト、画像代替テキスト、モバイル表示などを継続的に確認します。現時点で特定のアクセシビリティ規格への完全準拠を表明するものではありません。", principles: [{ label: "READ", text: "内容を読みやすく整える。" }, { label: "OPERATE", text: "操作しやすさを確認。" }, { label: "IMPROVE", text: "フィードバックから改善。" }], note: "利用上の問題を見つけた場合は、お問い合わせフォームからお知らせください。" },
  "/sitemap": { section: "SITEMAP", code: "14.2", trail: "SQAHIA DIGITAL / SITEMAP", title: "サイト全体を、\nひとつの地図に。", english: "SITEMAP", status: "CURRENT", lead: "SQAHIA Digitalの公式ページ、製品、フォーラム、運用情報への入口を整理します。", body: "HomeからAbout、Business、Products、Technology、Research、QA & Security、Downloads、Projects、News、Careers、Contact、Forumへ移動できます。新しいページは公開時にこの地図へ追加します。", principles: [{ label: "COMPANY", text: "考え方と現在地。" }, { label: "ECOSYSTEM", text: "製品・技術・研究。" }, { label: "OPERATIONS", text: "運用・連絡・公式記録。" }], children: sitemapChildren },
  "/downloads": { section: "DOWNLOADS", code: "07", trail: "SQAHIA DIGITAL / DOWNLOADS", title: "配布を、\n正確な情報から。", english: "DOWNLOADS", status: "PREPARING", lead: "SQAHIA Digitalの製品ダウンロードとリリース情報を集約するページです。", body: "HeraixOS Kubなどの配布を行う場合は、Latest Release、Previous Releases、SHA-256、ISO Size、System Requirements、Release Notesを公式情報として掲載します。現在、公開可能なダウンロードはありません。", principles: [{ label: "RELEASES", text: "公開リリースは準備中。" }, { label: "INTEGRITY", text: "ハッシュ情報を掲載予定。" }, { label: "SUPPORT", text: "対応環境と注意事項を明記。" }] },
  "/technology-map": { section: "ECOSYSTEM", code: "08", trail: "SQAHIA DIGITAL / TECHNOLOGY MAP", title: "技術と製品を、\nひとつの地図に。", english: "SQAHIA DIGITAL ECOSYSTEM", status: "FUTURE PLAN", lead: "SQAHIA Digitalの事業、技術、製品がどのようにつながるかを示すエコシステムマップです。", body: "Software、AI、Entertainmentの各領域から、HeraixOS、Heraklion、Heraix IGRACへ接続し、Kub、API、Runtime、Store、Studioなどの構想へ広げます。各要素の公開状況は異なります。", principles: [{ label: "SOFTWARE", text: "HeraixOS / Kub / API / Runtime。" }, { label: "AI", text: "Heraklion / LLM / Agents。" }, { label: "ENTERTAINMENT", text: "IGRAC / Gaming / TBL。" }] },
  "/garage": { section: "PROJECTS", code: "11.1", trail: "PROJECTS / GARAGE SYSTEM", title: "アイデアを、\nエンターテインメントに。", english: "GARAGE SYSTEM / THIRD-PARTY GARAGE", status: "FUTURE PLAN", lead: "Garage制度は、外部のクリエイターや小さなチームの「やってみたい」を、短期間・小予算で試すためのSQAHIA Digitalの参加制度です。", body: "完成された企画だけを求めるのではなく、まだ粗いアイデアを持ち寄り、試作・検証・改善を通じて次の形を見つけます。成功した企画はProjectへ進み、継続的な制作体制で育てます。成立しない場合も、経験を次の挑戦へ活かすことを大切にします。", principles: [{ label: "TRY", text: "新しいアイデアを小さく始める。" }, { label: "MAKE", text: "実際に動く試作をつくる。" }, { label: "LEARN", text: "反応とデータから次を判断する。" }], garageSystem: { intro: "Garageは、アイデアと事業の間に置く実験のステージです。SQAHIA Digitalがすべてを約束する制度ではなく、企画の相性、実現可能性、参加条件を確認しながら一緒に進めます。", stages: [{ label: "アイデア", english: "IDEA", detail: "誰かの「やってみたい」から始まります。", bullets: ["企画・コンセプト作成", "市場調査・初期構想", "参加メンバーの確認"] }, { label: "Garage", english: "GARAGE", detail: "少人数・短期間・小予算で、アイデアを実験します。", bullets: ["目安：3〜5人", "目安：約3か月", "予算・権利・役割を事前確認"] }, { label: "Project", english: "PROJECT", detail: "Garageの結果をもとに、本格的な開発・検証へ進みます。", bullets: ["詳細設計", "開発・制作", "テスト・改善・事業性評価"] }, { label: "Studio", english: "STUDIO", detail: "継続して制作する専属チームを編成します。", bullets: ["専門チーム編成", "大規模開発・制作", "品質管理・マーケティング準備"] }, { label: "Business", english: "BUSINESS", detail: "継続的な事業として、作品とサービスを届けます。", bullets: ["サービス運営", "販売・収益化", "ブランド展開・継続"] }], roles: [{ label: "試す", detail: "新しいアイデアを小さく始め、リスクを抑えて実験します。" }, { label: "作る", detail: "企画書だけで終わらせず、実際に動くものへ変えます。" }, { label: "検証する", detail: "ユーザーの反応やデータをもとに、次の価値を判断します。" }, { label: "撤退する", detail: "うまくいかない場合は、潔く撤退し、学びを次の挑戦へ活かします。" }], outcomes: [{ label: "成功", detail: "Projectへ進み、継続的な開発・制作を検討します。" }, { label: "不成立", detail: "Sunset Ruleにより終了し、成果物・経験・判断理由を次へ活かします。" }], cta: { href: contactFormUrl, label: "サードパーティーガレージへ参加申請する", note: "Microsoft Formsが新しいタブで開きます。フォーム送信後、企画内容・参加条件・権利関係などを確認します。現時点では参加を確約するものではありません。" } }, note: "Garage制度、予算、期間、採択基準、権利条件は将来計画です。参加募集の開始時期や具体的な条件は、運用体制が整い次第このページで更新します。" },
  "/projects": { section: "PROJECTS", code: "11", trail: "SQAHIA DIGITAL / PROJECTS", title: "プロジェクトを、\n記録として残す。", english: "PROJECTS", status: "CURRENT", lead: "SQAHIA Digitalの公開プロジェクトと研究記録を一覧するアーカイブです。", body: "Project：TBL、Project：LanguageHaven、研究開発など、公開範囲が確定したものから目的、背景、更新記録を整理します。各プロジェクトの状態と情報量は異なります。", principles: [{ label: "PUBLIC", text: "公開可能なプロジェクトを記録。" }, { label: "PROCESS", text: "背景と設計の判断を残す。" }, { label: "CREDITS", text: "関係者と権利を正確に表記。" }], children: projectChildren },
  "/news": { section: "NEWS", code: "06", trail: "SQAHIA DIGITAL / NEWS", title: "変化を、\n正式に知らせる。", english: "NEWS", status: "CURRENT", lead: "ユーザーや消費者の皆様にスポンサーの商品を隠して体験させる内容を含んだSPDE募集について、謝罪と中止の公式告知を掲載しています。", body: "会社情報、製品公開、研究発表、採用、イベントなどの確定情報は、このページで時系列にお知らせします。現在公開されている公式告知は、スポンサー商品を隠して体験させる部分がステルスマーケティングに該当する問題となったSPDEプロジェクトの中止と謝罪に関する記録です。", principles: [{ label: "OFFICIAL", text: "確定情報の一次発信。" }, { label: "ARCHIVE", text: "発表の履歴を保存。" }, { label: "UPDATE", text: "確定した情報を順次掲載。" }], children: [{ title: "SPDE Cancellation Notice", href: "/news/spde-cancellation", status: "CURRENT", description: "SPDEの中止理由、謝罪、再発防止の公式告知。" }, { title: "News Archive", href: "/news/archive", status: "PREPARING", description: "記事を継続して整理する公式アーカイブ。" }] },
  "/news/archive": { section: "NEWS", code: "06.1", trail: "NEWS / ARCHIVE", title: "発表を、\n後から辿れる形へ。", english: "NEWS ARCHIVE", status: "PREPARING", lead: "ニュース記事を、公式記録として公開・更新するためのアーカイブです。", body: "製品・会社に関する正式発表は準備中です。初回の正式発表以降は、公開日、対象プロダクト、本文、関連リンク、更新履歴を記事単位で掲載します。", principles: [{ label: "DATE", text: "公開日を記録する。" }, { label: "SOURCE", text: "一次情報を明示する。" }, { label: "REVISION", text: "更新履歴を残す。" }], children: [{ title: "News Archive Setup", href: "/news/archive-setup", status: "CURRENT", description: "公式記録の公開形式を整備したサイト更新。" }, { title: "SPDE Cancellation Notice", href: "/news/spde-cancellation", status: "CURRENT", description: "SPDEの中止と謝罪に関する公式告知。" }] },
  "/news/archive-setup": { section: "NEWS", code: "06.1.1", trail: "NEWS / ARCHIVE / SETUP", title: "News Archiveの\n公開準備について。", english: "SITE UPDATE / 2026-08-26", status: "CURRENT", lead: "SQAHIA Digitalは、製品・研究・会社情報の正式な発表を記録するNews Archiveの公開形式を整備しました。", body: "このページは、ニュース記事詳細の公開形式を示す初回のサイト更新記録です。HeraixOS Kub、Heraklion、Project：TBLなどの製品・プロジェクトに関する具体的な発表は、本記録には含みません。確定した情報だけを、今後の記事として掲載します。", principles: [{ label: "DATE", text: "2026年8月26日" }, { label: "SCOPE", text: "News Archiveの公開形式。" }, { label: "NEXT", text: "確定情報から記事を追加。" }], note: "本記事はサイト構造の更新記録です。製品の一般提供、リリース日、技術仕様、協業発表を意味するものではありません。" },
  "/news/spde-cancellation": { section: "NEWS", code: "06.1.2", trail: "NEWS / SPDE CANCELLATION", title: "SPDEを、\n中止したことについて。", english: "OFFICIAL NOTICE / 2026-12-09", status: "CURRENT", lead: "SPDEを行う際、ユーザーや消費者の皆様にスポンサーの商品であることを隠して体験させる内容を含めました。この部分がステルスマーケティングに該当するため、問題となりました。広告・宣伝であることの表示も不十分でした。", body: "関係者、スポンサー、ユーザー、消費者の皆様にご迷惑とご不信を招いたことをお詫びします。スポンサーの商品であることを隠して体験させる内容を募集・掲載したことは、広告であることを明示して公正に伝えるべきだった私たちの責任を欠くものでした。SPDEプロジェクトは中止し、関連する募集、宣伝、将来計画の掲載を停止しました。今後は広告・協賛・提供・個人的な意見を明確に区別し、掲載前の確認手順と表示ルールを整備します。", principles: [{ label: "DATE", text: "2026年12月9日" }, { label: "CAUSE", text: "ユーザーや消費者にスポンサー商品を隠して体験させる内容を含めた。" }, { label: "DECISION", text: "SPDEプロジェクトを中止。" }], note: "事実関係や対応に変更がある場合は、公式サイトで更新します。" },
  "/careers": { section: "CAREERS", code: "07", trail: "SQAHIA DIGITAL / CAREERS", title: "次の体験を、\n一緒につくる。", english: "CAREERS", status: "PREPARING", lead: "SQAHIA Digitalは、エンターテイメントを中心に、ソフトウェア開発と研究記録の整備に取り組んでいます。現在は、最初の仲間を迎えるための準備期間です。", body: "募集職種の一覧は公開していますが、応募受付と正式な採用条件の提示はまだ開始していません。未熟さと無邪気さを大切にしながら、面白いと思う方向へ試し、作品と技術を育てる人を迎えられる体制を整えています。応募受付を開始する場合は、募集状態、契約形態、報酬、選考条件を個別に更新します。", principles: [{ label: "WHO", text: "面白いを起点に、まず試せる人。" }, { label: "HOW", text: "未熟さを学びに、無邪気さを行動に変える。" }, { label: "WHEN", text: "体制と募集条件が整い次第、受付開始。" }], careers: true, note: "募集職種の一覧を公開しました。各職種は募集準備中・将来募集予定・制度準備中のいずれかで、現在すべての職種が募集中という意味ではありません。" },
  "/contact": {
    section: "CONTACT", code: "08", trail: "SQAHIA DIGITAL / CONTACT", title: "正しい窓口へ、\n正確に届ける。", english: "CONTACT", status: "PREPARING",
    lead: "事業、報道、採用、一般のお問い合わせを、専用フォームで受け付けています。",
    body: "お問い合わせ内容に応じて、下層の窓口またはMicrosoft Formsフォームをご利用ください。フォーム送信後、内容を確認のうえ担当者よりご連絡します。",
    principles: [{ label: "BUSINESS", text: "協業・業務に関する窓口。" }, { label: "PRESS", text: "取材・メディアに関する窓口。" }, { label: "GENERAL", text: "その他のお問い合わせ窓口。" }], children: contactChildren,
  },
  "/contact/business": { section: "CONTACT", code: "08.1", trail: "CONTACT / BUSINESS", title: "Business\nContact", english: "BUSINESS CONTACT", status: "PREPARING", lead: "協業・業務に関するお問い合わせ窓口です。", body: "協業、業務提携、プロジェクトに関するご相談は、指定のMicrosoft Formsフォームからお送りください。", principles: [{ label: "SCOPE", text: "協業・業務の相談。" }, { label: "STATUS", text: "連絡先は準備中。" }, { label: "UPDATE", text: "確定後に公式公開。" }] },
  "/contact/press": { section: "CONTACT", code: "08.2", trail: "CONTACT / PRESS", title: "Press\nContact", english: "PRESS CONTACT", status: "PREPARING", lead: "取材・メディアに関するお問い合わせ窓口です。", body: "取材、掲載、メディア関連のご連絡は、指定のMicrosoft Formsフォームからお送りください。", principles: [{ label: "MEDIA", text: "取材・メディアの窓口。" }, { label: "MATERIALS", text: "公式素材は準備中。" }, { label: "STATUS", text: "連絡先は未公開。" }] },
  "/contact/recruitment": { section: "CONTACT", code: "08.3", trail: "CONTACT / RECRUITMENT", title: "Recruitment\nContact", english: "RECRUITMENT CONTACT", status: "PREPARING", lead: "採用情報の公開と応募受付に関する案内ページです。", body: "現在は募集準備中ですが、採用に関するご連絡や関心の共有は、指定のMicrosoft Formsフォームからお送りいただけます。", principles: [{ label: "NOW", text: "募集準備中です。" }, { label: "LINK", text: "募集開始時はCAREERSへ掲載。" }, { label: "PRIVACY", text: "情報の取り扱いを明示します。" }] },
  "/contact/general": { section: "CONTACT", code: "08.4", trail: "CONTACT / GENERAL", title: "General\nContact", english: "GENERAL CONTACT", status: "PREPARING", lead: "その他のお問い合わせ窓口です。", body: "ご相談内容が他の窓口に当てはまらない場合は、指定のMicrosoft Formsフォームからお送りください。", principles: [{ label: "GENERAL", text: "一般のお問い合わせ。" }, { label: "RESPONSE", text: "対応範囲は準備中。" }, { label: "STATUS", text: "連絡先は未公開。" }] },
};

const sectionExpansion: Record<string, DetailCard[]> = {
  ABOUT: [
    { label: "READ THIS", title: "現在と構想を分けて読む", body: "CURRENTは現在確認できる事実、PREPARINGは公開準備中の領域、FUTURE PLANは法人化後を含む構想を示します。確定していない計画を実績として扱いません。" },
    { label: "WORKING METHOD", title: "小さく試し、記録する", body: "企画をいきなり大きく固定せず、目的・仮説・試作・反応・次の判断を順に記録します。うまくいかなかった試みも、次の制作に使える知識として残します。" },
    { label: "NEXT UPDATE", title: "事実が増えた時に更新", body: "活動、公開プロジェクト、組織、法人化計画に新しい確定情報が生まれた時点で、日付と状態を明示してこのサイトへ追加します。" },
  ],
  BUSINESS: [
    { label: "VALUE LOOP", title: "体験から技術へ、技術から体験へ", body: "エンターテインメントで見つけた課題をソフトウェアへ戻し、技術で得た可能性を作品へ戻す循環を事業の基本単位として考えています。" },
    { label: "OPERATING MODEL", title: "領域ごとに公開状態を管理", body: "現在活動している領域、制作・検証を準備している領域、法人化後に広げる領域を混在させず、各ページのステータスで明示します。" },
    { label: "NEXT UPDATE", title: "公開できる成果から追加", body: "プロジェクトの目的、参加方法、提供条件、対応環境などが確定したものから、ニュース・製品・プロジェクト記録へ反映します。" },
  ],
  PRODUCTS: [
    { label: "PRODUCT RECORD", title: "製品と研究を同じ基準で記録", body: "製品名だけでなく、目的、利用者、提供状態、対応環境、更新履歴、未確定事項を一緒に掲載し、構想と提供中の機能を区別します。" },
    { label: "RELEASE GATE", title: "公開前に確認すること", body: "配布物、ライセンス、システム要件、インストール方法、既知の問題、問い合わせ先が揃うまでは、ダウンロード可能とは表示しません。" },
    { label: "NEXT UPDATE", title: "仕様・デモ・リリースノート", body: "各プロダクトで公開条件が整い次第、画面、仕様、対応環境、変更履歴をページ単位で追加します。未実装の機能は予定として表示します。" },
  ],
  TECHNOLOGY: [
    { label: "ARCHITECTURE", title: "再利用できる技術を育てる", body: "OS、Runtime、API、開発ツールなどを単発の制作物ではなく、複数の作品やサービスへ応用できる技術資産として整理します。" },
    { label: "ENGINEERING NOTE", title: "採用技術は確定後に明記", body: "技術名を将来の候補として紹介することと、実際に採用・公開していることを分けます。公開する仕様には対象バージョンと検証範囲を添えます。" },
    { label: "NEXT UPDATE", title: "開発者向け資料を段階公開", body: "API仕様、サンプル、ビルド手順、互換性、変更履歴など、外部の開発者が再現できる情報から順に追加します。" },
  ],
  RESEARCH: [
    { label: "RESEARCH LOGIC", title: "問い・試作・判断を残す", body: "研究ページでは、何を知りたいのか、どの方法を試したのか、何が分かったのか、次に何をしないのかを記録します。" },
    { label: "STATUS", title: "Active / Experimental / Archived", body: "進行中、検証中、開発停止・保存の状態を分けます。アーカイブは現行製品や開発継続を意味せず、過去の判断を参照するための記録です。" },
    { label: "NEXT UPDATE", title: "検証結果と資料を追加", body: "再現可能な結果、公開可能な資料、更新日が揃った研究から、プロジェクトログやニュースアーカイブへ接続します。" },
  ],
  "QA & SECURITY": [
    { label: "QUALITY LOOP", title: "作る前から検証を設計", body: "要件、実装、テスト、既知の問題、リリース判断を分けて記録し、問題を隠すのではなく、利用者が判断できる情報として公開します。" },
    { label: "SECURITY", title: "機密情報をフォームへ送らない", body: "脆弱性の可能性を連絡する場合も、パスワード、トークン、個人情報、第三者の機密情報は送信しないでください。再現に必要な最小限の情報だけを共有してください。" },
    { label: "NEXT UPDATE", title: "報告範囲と対応方針を明文化", body: "製品の一般提供と運用体制が整った段階で、対応バージョン、受付方法、公開方針、更新履歴を正式版として掲載します。" },
  ],
  DOWNLOADS: [
    { label: "DOWNLOAD POLICY", title: "配布物は検証情報とセット", body: "ファイルだけを置くのではなく、対象環境、インストール方法、サイズ、ハッシュ、ライセンス、既知の問題を同じリリース記録に掲載します。" },
    { label: "CURRENT STATE", title: "公開可能な製品は準備中", body: "現時点では一般向けの正式な製品ダウンロードを掲載していません。非公式ミラーや未検証ファイルを公式配布物として扱いません。" },
    { label: "NEXT UPDATE", title: "公式リリースページを追加", body: "HeraixOS Kubなどの配布条件が整った場合、リリース番号、対応環境、導入手順、SHA-256、変更履歴をまとめて公開します。" },
  ],
  PROJECTS: [
    { label: "PROJECT RECORD", title: "目的・状態・関係者を明記", body: "各プロジェクトは、何をつくるのか、現在どの段階か、誰が関わるのか、どこまで公開できるのかを分けて記録します。" },
    { label: "PARTICIPATION", title: "参加方法はプロジェクトごとに異なる", body: "TBLの閲覧、Garageへの提案、将来の協力募集などは同じものではありません。参加条件と受付状況が確定したページだけで案内します。" },
    { label: "NEXT UPDATE", title: "更新ログと成果物を接続", body: "公開できる成果物、変更点、終了理由、次の判断をニュースや各プロジェクトページから追えるように整備します。" },
  ],
  NEWS: [
    { label: "EDITORIAL POLICY", title: "確定した情報だけを発表", body: "ニュースは宣伝用の予告ではなく、会社情報、製品、研究、採用、協業に関する確認済みの一次記録として掲載します。" },
    { label: "ARTICLE FORMAT", title: "日付・対象・変更点を残す", body: "記事には公開日、対象ページや製品、発表内容、関連リンク、更新履歴を付け、後から読んでも状況を理解できる形にします。" },
    { label: "NEXT UPDATE", title: "最初の正式発表から運用開始", body: "公開可能な製品リリース、会社情報の更新、研究成果が確定した時点で、News Archiveへ記事を追加します。" },
  ],
  CAREERS: [
    { label: "WORK STYLE", title: "未熟さを、学びに変える", body: "完成された経歴だけでなく、つくったもの、試したこと、考えた過程を重視する採用方針を将来の基準として検討しています。" },
    { label: "CURRENT STATE", title: "職種一覧は計画段階", body: "掲載している20職種は受け入れ体制を考えるためのカタログです。すべての職種が現在募集中ではなく、条件は正式募集時に更新します。" },
    { label: "NEXT UPDATE", title: "募集条件を個別に公開", body: "応募受付を開始する場合は、対象職種、契約形態、報酬、作業場所、選考方法、個人情報の扱いを職種ごとに明示します。" },
  ],
  CONTACT: [
    { label: "BEFORE SENDING", title: "目的と背景を簡潔に", body: "お問い合わせの目的、関連するページやプロジェクト、希望する連絡内容、返信が必要かどうかを整理して送信してください。" },
    { label: "DO NOT SEND", title: "機密情報は記載しない", body: "パスワード、認証トークン、決済情報、第三者の個人情報、未公開の機密資料はフォームへ入力しないでください。" },
    { label: "NEXT STEP", title: "窓口と内容を確認して返信", body: "送信内容を確認し、必要に応じて追加情報を依頼します。返信時間や受付時間は公開していないため、緊急対応を保証する窓口ではありません。" },
  ],
};

const routeExpansion: Record<string, DetailCard[]> = {
  "/about/company": [
    { label: "CONFIRMED FACTS", title: "現在の事業者情報", body: "正式名称、代表者、静岡県沼津市という所在地表示、2025年12月25日の事業開始日は現在公開している確定情報です。電話番号の全体と受付時間は非公開です。" },
    { label: "LEGAL STATUS", title: "法人化前の個人事業主", body: "現在は個人事業主として活動しています。法人番号、資本金、登記上の本店所在地など、法人化後に確定する情報は掲載していません。" },
    { label: "PLANNED MILESTONE", title: "2028年12月25日を法人化予定日として記録", body: "法人化予定日は将来計画であり、設立済みであることや実現を保証するものではありません。変更が生じた場合は公式ページで更新します。" },
  ],
  "/business/entertainment": [
    { label: "PUBLIC PROJECT", title: "Project：TBLを現在の入口に", body: "TBLは現在公開しているEntertainment領域の記録です。四人のベースメンバーを起点に、人物・関係・出来事を加えて物語を広げる、ソフトを所持しないストーリーメーカーとして説明しています。" },
    { label: "SCOPE", title: "ゲーム・映像・音楽・参加型表現", body: "将来のEntertainment領域では、ゲームだけに限定せず、映像、音楽、インタラクティブコンテンツ、デジタルアートなどを検討します。具体的な提供時期は未確定です。" },
    { label: "NEXT UPDATE", title: "TBLのガイドラインと更新記録", body: "公開可能な人物設定、参加ルール、更新ログ、権利表記をTBL Forumと関連ページへ順次追加します。" },
  ],
  "/products/heraixos": [
    { label: "PRODUCT STATUS", title: "HeraixOSは準備中のプラットフォーム", body: "HeraixOSはコンピューティング環境、Runtime、Store、Studioを含む構想です。一般提供中のOSや完成済み製品としては案内していません。" },
    { label: "KUB RECORD", title: "Kubの仕様は未確定部分を明示", body: "CPUアーキテクチャ、対応ハードウェア、起動方式、配布形式、ライセンスは正式公開前です。推測で対応環境やリリース日を記載しません。" },
    { label: "NEXT UPDATE", title: "対応環境と導入手順を追加", body: "検証済みのビルドができた段階で、対応環境、インストール手順、既知の問題、ハッシュ、変更履歴をKub詳細とDownloadsへ掲載します。" },
  ],
  "/products/heraix-igrac": [
    { label: "PLATFORM SCOPE", title: "IGRAは総合ゲームプラットフォーム構想", body: "Heraix IGRACは、ゲームハードウェア、ゲームソフト、オンラインサービスを含む総合ゲームプラットフォームとして構想しています。商標利用許諾制度だけを指すものではありません。" },
    { label: "THREE LAYERS", title: "Create / Play / Publish", body: "つくる人、遊ぶ人、公開する人を分断せず、制作環境、ゲーム体験、配信・運用の接点を設計することを目指します。仕様や提供時期は未確定です。" },
    { label: "NEXT UPDATE", title: "構成要素と利用条件を分けて公開", body: "ハードウェア、ソフトウェア、オンライン機能ごとに、実装状況、利用条件、対応環境、ライセンスを確定した範囲で掲載します。" },
  ],
  "/products/heraklion": [
    { label: "RESEARCH STATUS", title: "サービス提供ではなく研究記録", body: "HeraklionはAI・LLM・マルチエージェントの研究開発プロジェクトです。一般利用可能なAIサービス、API、モデル提供を意味しません。" },
    { label: "ARCHITECTURE", title: "目的・計画・実行・検証の分離", body: "HQが目的と制約を整理し、Plannerが計画し、Executorが行動し、Reviewerが結果を確認する概念モデルを記録しています。" },
    { label: "NEXT UPDATE", title: "実験条件と評価方法を追加", body: "公開できる実験が生まれた場合、入力条件、使用モデル、評価方法、失敗例、再現手順を研究ノートとして追加します。" },
  ],
  "/contact": [
    { label: "ONE FORM", title: "公式Microsoft Formsへ集約", body: "Business、Press、Recruitment、Generalのいずれからも、指定のMicrosoft Formsを利用できます。下層ページでは送信前に必要な情報を整理しています。" },
    { label: "ROUTING", title: "目的に近い窓口を選ぶ", body: "協業はBusiness、取材はPress、採用・協力はRecruitment、その他はGeneralを選んでください。判断が難しい場合はGeneralを利用できます。" },
    { label: "RESPONSE", title: "受付時間と返信時間は非公開", body: "フォームは問い合わせ受付の入口であり、即時対応や返信を保証するものではありません。返信に必要な情報だけを記載してください。" },
  ],
};

function expansionFor(location: string, page: PageData): DetailCard[] {
  return routeExpansion[location] ?? sectionExpansion[page.section] ?? [
    { label: "CURRENT STATE", title: "このページの公開状況", body: `${labelFor(page.status)}として、公開できる情報と未確定の情報を分けて掲載しています。` },
    { label: "HOW TO READ", title: "事実・準備中・将来計画を区別", body: "記載内容は公開時点の情報です。提供中と表示されていない機能やサービスを、利用可能だと判断しないでください。" },
    { label: "NEXT UPDATE", title: "確定した内容から更新", body: "仕様、提供条件、更新履歴などが確認できたものから、このページと関連ページへ追加します。" },
  ];
}

const topLinks = [
  ["ABOUT", "/about"], ["BUSINESS", "/business"], ["PRODUCTS", "/products"], ["TECH", "/technology"], ["RESEARCH", "/research"], ["QA", "/qa-security"], ["DOWNLOADS", "/downloads"],
];

export default function CorporatePage() {
  const [rawLocation] = useLocation();
  const location = rawLocation.replace(/\/+$/, "") || "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const page = pages[location] ?? pages["/about"];
  const details = expansionFor(location, page);
  const isContactPage = location === "/contact" || location.startsWith("/contact/");
  const isInquiryCtaPage = isContactPage || ["/privacy", "/qa-security", "/security/reporting"].includes(location);

  return (
    <div className="min-h-screen bg-[#f6f3ec] text-[#121416] selection:bg-[#1748e8] selection:text-white">
      <header className="corporate-header sticky top-0 z-50 border-b border-[#121416]/12 bg-[#f6f3ec]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-[1520px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <a href="/" className="flex items-center gap-3" aria-label="SQAHIA Digitalホームへ"><img src="/manus-storage/sqahia-logo-official_8e289d78_b4e73e2c.png" alt="" className="official-logo h-10 w-10 object-contain" /><span className="brand-lockup font-display text-[14px] font-bold tracking-[-0.05em]">SQAHIA <span className="font-mono text-[8px] font-medium tracking-[0.18em] text-[#121416]/50">DIGITAL</span></span></a>
          <nav className="hidden items-center gap-4 xl:gap-5 lg:flex" aria-label="グローバルナビゲーション">{topLinks.map(([label, href]) => <a key={label} href={href} className="corporate-nav-link">{label}</a>)}<a href="/contact" className="corporate-contact-link">CONTACT <ArrowUpRight size={12} /></a></nav>
          <button type="button" onClick={() => setMenuOpen((open) => !open)} className="grid h-10 w-10 place-items-center border border-[#121416]/15 lg:hidden" aria-label={menuOpen ? "メニューを閉じる" : "メニューを開く"}>{menuOpen ? <X size={19} /> : <Menu size={19} />}</button>
        </div>
        {menuOpen && <nav className="border-t border-[#121416]/12 bg-[#f6f3ec] px-5 pb-6 pt-2 lg:hidden" aria-label="モバイルナビゲーション">{topLinks.map(([label, href], index) => <a key={label} href={href} onClick={() => setMenuOpen(false)} className="flex items-center justify-between border-b border-[#121416]/12 py-3.5 font-mono text-xs"><span><b className="mr-3 text-[#1748e8]">0{index + 1}</b>{label}</span><ChevronRight size={15} /></a>)}<a href="/contact" onClick={() => setMenuOpen(false)} className="mt-5 flex items-center justify-between bg-[#1748e8] px-4 py-4 font-mono text-[11px] tracking-[0.1em] text-white">CONTACT <ArrowUpRight size={15} /></a></nav>}
      </header>

      <main>
        <section className="corporate-hero relative overflow-hidden border-b border-[#121416]/15">
          <div className="corporate-hero-grid absolute inset-0" aria-hidden="true" />
          <div className="corporate-sigil" aria-hidden="true"><span /><i /><b /></div>
          <div className="relative mx-auto grid max-w-[1520px] gap-9 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-12 lg:px-10 lg:py-28">
            <div className="lg:col-span-3"><p className="section-kicker"><span>{page.code}</span>{page.section}</p></div>
            <div className="lg:col-span-8 lg:col-start-5"><p className="font-mono text-[10px] tracking-[0.13em] text-[#121416]/50">{page.trail}</p><h1 className="mt-5 whitespace-pre-line font-display text-[clamp(3.15rem,7vw,7.8rem)] font-bold leading-[0.86] tracking-[-0.08em]">{page.title}</h1><div className="mt-10 grid gap-6 border-t border-[#121416]/18 pt-5 md:grid-cols-[1fr_auto] md:items-end"><p className="max-w-2xl text-[15px] leading-8 text-[#121416]/75">{page.lead}</p><StatusBadge status={page.status} /></div></div>
          </div>
          <div className="relative mx-auto max-w-[1520px] border-t border-[#121416]/15 px-5 sm:px-8 lg:px-10"><div className="grid grid-cols-2 divide-x divide-[#121416]/15 sm:grid-cols-4"><MicroStat label="SECTION" value={page.section} /><MicroStat label="STATUS" value={labelFor(page.status)} /><MicroStat label="DOCUMENT" value="Studio record" /><MicroStat label="ROUTE" value={location} /></div></div>
        </section>

        <section className="mx-auto grid max-w-[1520px] lg:grid-cols-12">
          <aside className="hidden border-r border-[#121416]/15 px-10 py-12 lg:col-span-3 lg:block"><div className="sticky top-[112px]"><p className="font-mono text-[9px] tracking-[0.14em] text-[#121416]/45">SITE TREE</p><a href="/" className="mt-5 flex items-center gap-2 border-y border-[#121416]/15 py-3 font-mono text-[10px] tracking-[0.08em] transition-colors hover:text-[#1748e8]"><ArrowLeft size={13} />HOME</a><a href="/forum" className="mt-7 block border border-[#121416]/15 p-4 transition-colors hover:border-[#1748e8]"><p className="font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">INVESTOR FORUM</p><p className="mt-2 font-display text-lg font-semibold tracking-[-0.04em]">株式会社への道</p><p className="mt-2 text-[11px] leading-5 text-[#121416]/60">将来の法人化計画を公開中</p></a></div></aside>
          <div className="px-5 py-14 sm:px-8 sm:py-20 lg:col-span-8 lg:col-start-5 lg:px-0">
            <p className="font-mono text-[10px] tracking-[0.12em] text-[#1748e8]">{page.english}</p>
            <div className="mt-5 grid gap-8 border-t-2 border-[#121416] pt-7 md:grid-cols-[minmax(0,1fr)_230px]"><div><p className="max-w-2xl text-[16px] leading-9 text-[#121416]/78">{page.body}</p>{location === "/contact/recruitment" && <a href="/careers" className="mt-7 inline-flex items-center gap-3 border-b border-[#1748e8] pb-2 font-mono text-[10px] tracking-[0.1em] text-[#1748e8]">CAREERSの採用情報を見る <ArrowUpRight size={15} /></a>}{isInquiryCtaPage && <a href={contactFormUrl} target="_blank" rel="noreferrer" className="mt-7 inline-flex items-center gap-3 bg-[#1748e8] px-5 py-4 font-mono text-[10px] tracking-[0.1em] text-white transition-transform hover:-translate-y-0.5">お問い合わせフォームを開く <ArrowUpRight size={15} /></a>}</div><div className="border-l border-[#121416]/18 pl-5"><p className="font-mono text-[9px] tracking-[0.1em] text-[#121416]/45">CONTENT STATUS</p><p className="mt-3 font-display text-xl font-semibold leading-tight tracking-[-0.04em]">{statusDescription(page.status)}</p></div></div>

            <div className="mt-16 grid border border-[#121416]/15 md:grid-cols-3">{page.principles.map((principle, index) => <div key={principle.label} className="min-h-[190px] border-b border-[#121416]/15 p-5 last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0"><span className="font-mono text-[10px] text-[#1748e8]">0{index + 1}</span><p className="mt-9 font-mono text-[9px] tracking-[0.11em] text-[#121416]/45">{principle.label}</p><p className="mt-3 font-display text-xl font-semibold leading-[1.15] tracking-[-0.04em]">{principle.text}</p></div>)}</div>

            <section className="mt-20" aria-labelledby="detail-brief-title">
              <div className="flex items-end justify-between border-b border-[#121416]/20 pb-4">
                <div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">DETAIL BRIEF / {page.section}</p><h2 id="detail-brief-title" className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">このページを、もう少し詳しく。</h2></div>
                <FileClock size={19} className="text-[#121416]/55" aria-hidden="true" />
              </div>
              <div className="mt-8 grid gap-px border border-[#121416]/15 bg-[#121416]/15 md:grid-cols-3">
                {details.map((detail, index) => <article key={detail.label} className="bg-[#f6f3ec] p-5 sm:p-6"><span className="font-mono text-[10px] text-[#1748e8]">0{index + 1}</span><p className="mt-8 font-mono text-[9px] tracking-[0.11em] text-[#121416]/45">{detail.label}</p><h3 className="mt-3 font-display text-xl font-semibold leading-tight tracking-[-0.04em]">{detail.title}</h3><p className="mt-4 text-[13px] leading-7 text-[#121416]/70">{detail.body}</p></article>)}
              </div>
            </section>

            <section className="section-artifact" aria-label={`${page.section}の編集図`}><div className="artifact-heading"><p>FIELD NOTE / {page.section}</p><span>{page.code}</span></div><div className="artifact-map">{page.principles.map((principle, index) => <div key={principle.label} className="artifact-node"><span>0{index + 1}</span><div><p>{principle.label}</p><strong>{principle.text}</strong></div></div>)}<i className="artifact-beam" /></div><p className="artifact-caption">{page.section === "ABOUT" ? "楽しさ、技術、観察を結び、次の体験へ。" : page.section === "BUSINESS" ? "体験をつくり、技術を育て、次を探る。" : page.section === "TECHNOLOGY" ? "試し、記録し、次の表現を可能にする。" : "つくる前と、公開した後をつなぐ記録。"}</p></section>

            {page.corporateInfo && <section className="mt-20"><div className="flex items-end justify-between border-b border-[#121416]/20 pb-4"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">CORPORATE PROFILE</p><h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">企業情報</h2></div><Building2 size={19} className="text-[#121416]/55" /></div><dl className="corporate-profile">{page.corporateInfo.map((item) => <div key={item.label}><dt>{item.label}</dt><dd><div className="flex flex-wrap items-center gap-2"><strong>{item.value}</strong>{item.future && <span className="profile-plan-badge">予定</span>}</div>{item.detail && <p>{item.detail}</p>}</dd></div>)}</dl></section>}

            {page.careers && <section className="mt-20" aria-label="募集職種一覧"><div className="flex flex-col justify-between gap-5 border-b border-[#121416]/20 pb-5 sm:flex-row sm:items-end"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">OPEN ROLES / PREPARATION STATUS</p><h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">募集職種一覧</h2></div><span className="border border-[#1748e8]/40 px-2 py-1 font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">20 ROLES / NOT OPEN YET</span></div><p className="mt-6 max-w-3xl text-[14px] leading-8 text-[#121416]/72">以下は、受け入れ体制の整備に向けて整理している職種一覧です。すべての職種が現在募集中ではありません。応募受付を開始する場合は、募集状態、契約形態、報酬、選考条件を個別に更新します。</p><div className="mt-8 divide-y divide-[#121416]/15 border-y border-[#121416]/15">{careerRoles.map((role) => <details key={role.id} className="group"><summary className="flex cursor-pointer list-none items-center gap-4 py-5 focus-visible:outline-2 focus-visible:outline-[#1748e8] focus-visible:outline-offset-4"><span className="font-mono text-[10px] text-[#1748e8]">{String(role.id).padStart(2, "0")}</span><div className="min-w-0 flex-1"><p className="font-mono text-[9px] tracking-[0.1em] text-[#121416]/45">{role.department}</p><h3 className="mt-1 font-display text-xl font-semibold tracking-[-0.04em]">{role.title}</h3></div><span className="hidden border border-[#121416]/20 px-2 py-1 text-[10px] text-[#121416]/65 sm:inline">{role.status}</span><ChevronRight size={17} className="transition-transform duration-200 group-open:rotate-90" /></summary><div className="grid gap-5 border-t border-[#121416]/10 pb-6 pt-5 text-[12px] leading-6 text-[#121416]/72 sm:grid-cols-2"><div><p><strong>雇用形態：</strong>{role.employment}</p><p><strong>報酬：</strong>{role.compensation}</p><p><strong>作業場所：</strong>{role.location}</p><p><strong>募集開始予定：</strong>{role.start}</p></div><div><p><strong>必要スキル：</strong>{role.skills}</p><p><strong>歓迎スキル：</strong>{role.welcome}</p><p><strong>担当：</strong>{role.projects}</p><p><strong>応募時：</strong>{role.application}</p><p><strong>流れ：</strong>{role.process}</p></div></div></details>)}</div><a href={contactFormUrl} target="_blank" rel="noreferrer" className="mt-7 inline-flex items-center gap-3 bg-[#1748e8] px-5 py-4 font-mono text-[10px] tracking-[0.1em] text-white transition-transform hover:-translate-y-0.5">採用・協力に関心を伝える <ArrowUpRight size={15} /></a></section>}

            {page.specifications && <section className="mt-20" aria-label={`${page.specifications.title}の仕様情報`}><div className="flex flex-col justify-between gap-5 border-b border-[#121416]/20 pb-5 sm:flex-row sm:items-end"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">PRODUCT SPECIFICATION</p><h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">{page.specifications.title}</h2></div><span className="border border-[#1748e8]/40 px-2 py-1 font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">PRE-RELEASE</span></div><p className="mt-6 max-w-3xl text-[14px] leading-8 text-[#121416]/72">{page.specifications.description}</p><dl className="mt-8 grid border border-[#121416]/15 sm:grid-cols-2">{page.specifications.groups.map((item) => <div key={item.label} className="border-b border-[#121416]/15 p-5 odd:sm:border-r last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0"><dt className="font-mono text-[9px] tracking-[0.1em] text-[#121416]/45">{item.label}</dt><dd className="mt-3 font-display text-xl font-semibold leading-[1.2] tracking-[-0.04em]">{item.value}</dd>{item.note && <p className="mt-3 text-[12px] leading-6 text-[#121416]/62">{item.note}</p>}</div>)}</dl>{page.specifications.cta && <a href={page.specifications.cta.href} className="mt-7 inline-flex items-center gap-3 bg-[#1748e8] px-5 py-4 font-mono text-[10px] tracking-[0.1em] text-white transition-transform hover:-translate-y-0.5">{page.specifications.cta.label}<ArrowUpRight size={15} /></a>}</section>}

            {page.architecture && <section className="mt-20" aria-label={`${page.architecture.title}の概念図`}><div className="flex flex-col justify-between gap-5 border-b border-[#121416]/20 pb-5 sm:flex-row sm:items-end"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">AI ARCHITECTURE / CONCEPTUAL</p><h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">{page.architecture.title}</h2></div><span className="font-mono text-[9px] tracking-[0.1em] text-[#121416]/45">RESEARCH DIAGRAM / NOT A PRODUCT SPEC</span></div><p className="mt-6 max-w-3xl text-[14px] leading-8 text-[#121416]/72">{page.architecture.description}</p><div className="mt-8 overflow-hidden border border-[#121416]/15 bg-[#efebe2]"><div className="grid border-b border-[#121416]/15 md:grid-cols-[0.8fr_1.2fr]"><ArchitectureNode node={page.architecture.nodes[0]} index={1} emphasis="input" /><ArchitectureNode node={page.architecture.nodes[1]} index={2} emphasis="hq" /></div><div className="grid md:grid-cols-3">{page.architecture.nodes.slice(2).map((node, index) => <ArchitectureNode key={node.label} node={node} index={index + 3} emphasis="agent" />)}</div><div className="flex flex-col justify-between gap-3 border-t border-[#121416]/15 px-5 py-4 sm:flex-row sm:items-center"><p className="font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">REVIEW → PLANNER / LEARNING LOOP</p><p className="text-[12px] text-[#121416]/62">検証結果を次の計画と実行へ戻す循環モデル。</p></div></div></section>}

            {page.termsDocument && <TermsDocumentView document={page.termsDocument} />}

            {page.privacyDocument && <TermsDocumentView document={page.privacyDocument} />}

            {page.policyDocument && <section className="mt-20" aria-label={page.policyDocument.title}><div className="flex flex-col justify-between gap-5 border-b border-[#121416]/20 pb-5 sm:flex-row sm:items-end"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">{page.policyDocument.kicker}</p><h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">{page.policyDocument.title}</h2></div><span className="border border-[#1748e8]/40 px-2 py-1 font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">{page.policyDocument.tag}</span></div><div className="mt-8 divide-y divide-[#121416]/15 border-y border-[#121416]/15">{page.policyDocument.sections.map((item, index) => <article key={item.title} className="grid gap-3 py-6 md:grid-cols-[48px_180px_1fr]"><span className="font-mono text-[10px] text-[#1748e8]">{String(index + 1).padStart(2, "0")}</span><div><p className="font-mono text-[9px] tracking-[0.1em] text-[#121416]/45">{item.summary}</p><h3 className="mt-2 font-display text-xl font-semibold tracking-[-0.04em]">{item.title}</h3></div><p className="text-[13px] leading-7 text-[#121416]/72">{item.detail}</p></article>)}</div>{page.policyDocument.cta && <><a href={page.policyDocument.cta.href} target={page.policyDocument.cta.href.startsWith("http") ? "_blank" : undefined} rel={page.policyDocument.cta.href.startsWith("http") ? "noreferrer" : undefined} className="mt-7 inline-flex items-center gap-3 bg-[#1748e8] px-5 py-4 font-mono text-[10px] tracking-[0.1em] text-white transition-transform hover:-translate-y-0.5">{page.policyDocument.cta.label} <ArrowUpRight size={15} /></a><p className="mt-3 text-[11px] leading-6 text-[#121416]/58">{page.policyDocument.cta.note}</p></>}</section>}

            {page.projectHighlight && <section className="project-highlight mt-20" aria-label={`${page.projectHighlight.title}の公開情報`}><div className="project-highlight-top"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">{page.projectHighlight.english}</p><h2 className="mt-3 font-display text-4xl font-semibold tracking-[-0.06em]">{page.projectHighlight.title}</h2></div><span className="project-public-badge">{page.projectHighlight.status}</span></div><p className="mt-7 max-w-2xl text-[15px] leading-8 text-[#121416]/75">{page.projectHighlight.body}</p><div className="project-highlight-mark"><span>PUBLIC / TBL</span><i /></div></section>}

            {page.storyMaker && <section className="tbl-story-system mt-20" aria-label="TBLストーリーメーカーの構造"><div className="tbl-section-heading"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">TBL STORY SYSTEM</p><h2 className="mt-3 font-display text-4xl font-semibold tracking-[-0.06em]">物語を、追加できる。</h2></div><span className="font-mono text-[10px] tracking-[0.1em] text-[#121416]/45">BASE / 04</span></div><p className="mt-7 max-w-2xl text-[15px] leading-8 text-[#121416]/75">{page.storyMaker.intro}</p><div className="tbl-member-grid">{page.storyMaker.members.map((member, index) => <div className="tbl-member-card" key={member.name}><span>0{index + 1}</span><div className="tbl-member-glyph" aria-hidden="true" /><h3>{member.name}</h3><p>{member.role}</p></div>)}</div><div className="tbl-storyline"><span>STORYLINE / BASE MEMBERS → YOUR CAST</span><strong>{page.storyMaker.storyline}</strong></div><div className="tbl-expansion-note"><p className="font-mono text-[9px] tracking-[0.11em] text-[#1748e8]">STORY EXPANSION</p><strong>{page.storyMaker.expansion}</strong></div><div className="tbl-principles"><p className="font-mono text-[9px] tracking-[0.11em] text-[#121416]/45">TBLの三原則</p>{page.storyMaker.principles.map((principle, index) => <div key={principle}><span>0{index + 1}</span><p>{principle}</p></div>)}</div></section>}

            {page.garageSystem && <section className="mt-20" aria-label="Garage制度の説明"><div className="flex flex-col justify-between gap-5 border-b border-[#121416]/20 pb-5 sm:flex-row sm:items-end"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">GARAGE SYSTEM / CPP</p><h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">小さく試し、育てる。</h2></div><span className="border border-[#1748e8]/40 px-2 py-1 font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">FUTURE PLAN</span></div><p className="mt-6 max-w-3xl text-[14px] leading-8 text-[#121416]/72">{page.garageSystem.intro}</p><div className="mt-8 grid gap-px overflow-hidden border border-[#121416]/15 bg-[#121416]/15 lg:grid-cols-5">{page.garageSystem.stages.map((stage, index) => <article key={stage.english} className={`bg-[#efebe2] p-5 ${index === 1 ? "ring-2 ring-inset ring-[#1748e8]" : ""}`}><div className="flex items-start justify-between gap-3"><span className="font-mono text-[10px] text-[#1748e8]">0{index + 1}</span><span className="font-mono text-[9px] tracking-[0.08em] text-[#121416]/45">{stage.english}</span></div><h3 className="mt-8 font-display text-2xl font-semibold tracking-[-0.05em]">{stage.label}</h3><p className="mt-4 min-h-[72px] text-[13px] leading-6 text-[#121416]/72">{stage.detail}</p><ul className="mt-5 space-y-2 border-t border-[#121416]/15 pt-4">{stage.bullets.map((bullet) => <li key={bullet} className="text-[11px] leading-5 text-[#121416]/65">・{bullet}</li>)}</ul></article>)}</div><div className="mt-8 grid gap-3 sm:grid-cols-2"><div className="border border-[#1748e8] bg-[#1748e8]/5 p-5"><p className="font-mono text-[10px] tracking-[0.1em] text-[#1748e8]">SUCCESS → PROJECT</p><p className="mt-3 font-display text-xl font-semibold tracking-[-0.04em]">Garageから、次の制作へ。</p><p className="mt-3 text-[13px] leading-6 text-[#121416]/68">{page.garageSystem.outcomes[0].detail}</p></div><div className="border border-[#121416]/20 p-5"><p className="font-mono text-[10px] tracking-[0.1em] text-[#121416]/55">SUNSET RULE / HONORABLE EXIT</p><p className="mt-3 font-display text-xl font-semibold tracking-[-0.04em]">不成立も、次の資産に。</p><p className="mt-3 text-[13px] leading-6 text-[#121416]/68">{page.garageSystem.outcomes[1].detail}</p></div></div><div className="mt-8 border-y border-[#121416]/15 py-6"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start"><div><p className="font-mono text-[10px] tracking-[0.1em] text-[#1748e8]">GARAGEの役割</p><h3 className="mt-2 font-display text-2xl font-semibold tracking-[-0.05em]">試す。作る。検証する。撤退する。</h3></div><p className="max-w-md text-[13px] leading-7 text-[#121416]/68">成功だけを前提にせず、挑戦の過程で得た経験を次の企画へ循環させます。</p></div><div className="mt-6 grid gap-3 sm:grid-cols-2">{page.garageSystem.roles.map((role) => <div key={role.label} className="border border-[#121416]/15 p-4"><p className="font-display text-lg font-semibold tracking-[-0.04em]">{role.label}</p><p className="mt-2 text-[12px] leading-6 text-[#121416]/65">{role.detail}</p></div>)}</div></div><a href={page.garageSystem.cta.href} target="_blank" rel="noreferrer" className="mt-7 inline-flex items-center gap-3 bg-[#1748e8] px-5 py-4 font-mono text-[10px] tracking-[0.1em] text-white transition-transform hover:-translate-y-0.5">{page.garageSystem.cta.label}<ArrowUpRight size={15} /></a><p className="mt-3 text-[11px] leading-6 text-[#121416]/58">{page.garageSystem.cta.note}</p></section>}

            {page.researchRecords && <section className="mt-20" aria-label="Research project archive"><div className="flex flex-col justify-between gap-5 border-b border-[#121416]/20 pb-5 sm:flex-row sm:items-end"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">RESEARCH ARCHIVE / PROJECT LOGS</p><h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">記録を、残す。</h2></div><span className="font-mono text-[9px] tracking-[0.1em] text-[#121416]/45">ARCHIVED RECORDS</span></div><div className="mt-8 grid gap-3 md:grid-cols-2">{page.researchRecords.map((record, index) => <article key={record.title} className={`border p-5 ${index === 0 ? "border-[#1748e8]/55 bg-[#1748e8]/[0.04]" : "border-[#121416]/20 bg-[#efebe2]"}`}><div className="flex items-start justify-between gap-4"><p className="font-mono text-[10px] tracking-[0.1em] text-[#1748e8]">{record.eyebrow}</p><span className="border border-[#121416]/20 px-2 py-1 font-mono text-[9px] tracking-[0.08em] text-[#121416]/55">{record.status}</span></div><h3 className="mt-8 font-display text-3xl font-semibold tracking-[-0.055em]">{record.title}</h3><p className="mt-4 text-[13px] leading-7 text-[#121416]/72">{record.description}</p><p className="mt-6 border-t border-[#121416]/15 pt-4 font-mono text-[10px] tracking-[0.1em] text-[#121416]/55">LOG / {record.log}</p>{record.archiveHref && <a href={record.archiveHref} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-3 border-b border-[#1748e8] pb-2 font-mono text-[10px] tracking-[0.1em] text-[#1748e8]">{record.archiveLabel} <ArrowUpRight size={15} /></a>}</article>)}</div></section>}

            {page.children && <section className="mt-20"><div className="flex items-end justify-between border-b border-[#121416]/20 pb-4"><div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">EXPLORE</p><h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">関連ページ</h2></div><Route size={18} className="text-[#121416]/50" /></div><div className="divide-y divide-[#121416]/15">{page.children.map((child, index) => <a href={child.href} key={child.href} className="subpage-link group"><span className="font-mono text-[10px] text-[#1748e8]">{String(index + 1).padStart(2, "0")}</span><div><h3>{child.title}</h3><p>{child.description}</p></div><div className="flex items-center gap-3"><StatusBadge status={child.status} compact /><ArrowUpRight className="text-[#121416]/45 transition-transform duration-200 group-hover:translate-x-1 group-hover:-translate-y-1" size={17} /></div></a>)}</div></section>}

            {page.note && <aside className="mt-14 border border-[#1748e8]/45 bg-[#1748e8]/[0.04] p-5"><p className="font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">TRANSPARENCY NOTE</p><p className="mt-3 text-[13px] leading-7 text-[#121416]/74">{page.note}</p></aside>}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#121416]/15 bg-[#121416] px-5 py-7 text-white/60 sm:px-8 lg:px-10"><div className="mx-auto flex max-w-[1520px] flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><div className="flex items-center gap-3 text-white"><img src="/manus-storage/sqahia-logo-official_8e289d78_b4e73e2c.png" alt="" className="official-logo h-9 w-9" /><p className="brand-lockup font-display text-sm font-bold tracking-[-0.05em]">SQAHIA <span className="font-mono text-[8px] font-medium tracking-[0.18em] text-white/55">DIGITAL</span></p></div><p className="mt-3 font-mono text-[9px] tracking-[0.09em]">© {new Date().getFullYear()} SQAHIA DIGITAL</p></div><div className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-[9px] tracking-[0.08em]"><a href="/about">ABOUT</a><a href="/business">BUSINESS</a><a href="/products">PRODUCTS</a><a href="/technology">TECH</a><a href="/research">RESEARCH</a><a href="/s-air">S-AIR</a><a href="/qa-security">QA</a><a href="/downloads">DOWNLOADS</a><a href="/support">SUPPORT</a><a href="/privacy">PRIVACY</a><a href="/terms">TERMS</a><a href="/sitemap">MAP</a><a href="/contact">CONTACT</a></div></div></footer>
    </div>
  );
}

function TermsDocumentView({ document }: { document: { kicker: string; title: string; tag: string; markdown: string } }) {
  const blocks = document.markdown.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);

  return <section className="mt-20" aria-label={document.title}>
    <div className="flex flex-col justify-between gap-5 border-b border-[#121416]/20 pb-5 sm:flex-row sm:items-end">
      <div><p className="font-mono text-[10px] tracking-[0.11em] text-[#1748e8]">{document.kicker}</p><h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.055em]">{document.title}</h2></div>
      <span className="border border-[#1748e8]/40 px-2 py-1 font-mono text-[9px] tracking-[0.1em] text-[#1748e8]">{document.tag}</span>
    </div>
    <article className="terms-document mt-8 border-y border-[#121416]/15 py-8 sm:py-10">
      {blocks.map((block, index) => {
        const lines = block.split("\n");
        const first = lines[0];
        if (first.startsWith("# ")) return <h3 key={index} className="font-display text-3xl font-semibold tracking-[-0.055em]">{first.slice(2)}</h3>;
        if (first.startsWith("## ")) return <h4 key={index} className="mt-10 border-t border-[#121416]/15 pt-5 font-display text-2xl font-semibold tracking-[-0.045em]">{first.slice(3)}</h4>;
        if (first.startsWith("### ")) return <h5 key={index} className="mt-7 font-display text-xl font-semibold tracking-[-0.04em]">{first.slice(4)}</h5>;
        if (lines.some((line) => /^\s+- /.test(line)) && lines.some((line) => /^\d+\. /.test(line))) {
          const items: { title: string; bullets: string[] }[] = [];
          lines.forEach((line) => {
            if (/^\d+\. /.test(line)) items.push({ title: line.replace(/^\d+\. /, ""), bullets: [] });
            else if (/^\s+- /.test(line) && items.length > 0) items[items.length - 1].bullets.push(line.trim().slice(2));
          });
          return <ol key={index} className="mt-4 list-decimal space-y-5 pl-5 text-[13px] leading-7 text-[#121416]/75">{items.map((item) => <li key={item.title}>{formatTermsInline(item.title)}{item.bullets.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5">{item.bullets.map((bullet) => <li key={bullet}>{formatTermsInline(bullet)}</li>)}</ul>}</li>)}</ol>;
        }
        if (lines.every((line) => line.startsWith("- "))) return <ul key={index} className="mt-4 list-disc space-y-2 pl-5 text-[13px] leading-7 text-[#121416]/75">{lines.map((line) => <li key={line}>{formatTermsInline(line.slice(2))}</li>)}</ul>;
        if (lines.every((line) => /^\d+\. /.test(line))) return <ol key={index} className="mt-4 list-decimal space-y-2 pl-5 text-[13px] leading-7 text-[#121416]/75">{lines.map((line) => <li key={line}>{formatTermsInline(line.replace(/^\d+\. /, ""))}</li>)}</ol>;
        return <p key={index} className="mt-4 max-w-4xl text-[13px] leading-8 text-[#121416]/75">{formatTermsInline(lines.join(" "))}</p>;
      })}
    </article>
  </section>;
}

function formatTermsInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => part.startsWith("**") && part.endsWith("**") ? <strong key={index}>{part.slice(2, -2)}</strong> : part);
}

function StatusBadge({ status, compact = false }: { status: Status; compact?: boolean }) {
  const className = status === "CURRENT" ? "status-current" : status === "FUTURE PLAN" ? "status-future" : "status-preparing";
  return <span className={`status-badge ${className} ${compact ? "status-compact" : ""}`}>{labelFor(status)}</span>;
}

function MicroStat({ label, value }: { label: string; value: string }) {
  return <div className="min-h-[77px] px-3 py-4 first:pl-0 sm:px-5"><p className="font-mono text-[8px] tracking-[0.1em] text-[#121416]/42">{label}</p><p className="mt-2 truncate font-mono text-[10px] tracking-[-0.02em] text-[#121416]/70">{value}</p></div>;
}

function ArchitectureNode({ node, index, emphasis }: { node: { label: string; role: string; detail: string }; index: number; emphasis: "input" | "hq" | "agent" }) {
  const tone = emphasis === "hq" ? "bg-[#1748e8] text-white" : "bg-transparent text-[#121416]";
  return <article className={`relative min-h-[210px] border-b border-[#121416]/15 p-5 last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0 ${tone}`}><span className={`font-mono text-[10px] ${emphasis === "hq" ? "text-white/75" : "text-[#1748e8]"}`}>0{index}</span><p className={`mt-8 font-mono text-[9px] tracking-[0.12em] ${emphasis === "hq" ? "text-white/65" : "text-[#121416]/45"}`}>{node.label} / {node.role}</p><h3 className="mt-3 font-display text-2xl font-semibold tracking-[-0.045em]">{node.label}</h3><p className={`mt-4 max-w-sm text-[13px] leading-7 ${emphasis === "hq" ? "text-white/82" : "text-[#121416]/70"}`}>{node.detail}</p>{emphasis !== "agent" && <i className={`absolute -bottom-px right-0 h-px w-10 ${emphasis === "hq" ? "bg-white" : "bg-[#1748e8]"}`} />}</article>;
}

function labelFor(status: Status) { return status === "CURRENT" ? "NOW" : status === "FUTURE PLAN" ? "EXPLORING" : "IN PROGRESS"; }
function statusDescription(status: Status) { return status === "CURRENT" ? "今、公開している情報です。" : status === "FUTURE PLAN" ? "探究・構想として共有しています。" : "公開に向けて情報を整えています。"; }
