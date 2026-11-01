export type CareerStatus = "募集準備中" | "将来募集予定" | "制度準備中";

export type CareerRole = {
  id: number;
  department: string;
  title: string;
  status: CareerStatus;
  employment: string;
  compensation: string;
  location: string;
  skills: string;
  welcome: string;
  projects: string;
  application: string;
  process: string;
  start: string;
};

export const careerRoles: CareerRole[] = [
  { id: 1, department: "経営・管理", title: "事務職・総務スタッフ", status: "募集準備中", employment: "業務委託・アルバイト・将来的な正社員", compensation: "有償を原則とする（条件は個別相談）", location: "在宅勤務・本部オフィス", skills: "基本的なPC操作、文書作成、情報整理、連絡対応", welcome: "Excel、Word、Google Workspace、経理・総務経験", projects: "SQAHIA Digital本部、各Studio・Project", application: "氏名、年齢、自己紹介、PCスキル、活動可能時間", process: "書類確認 → 面談 → 業務説明 → 条件合意 → 参加", start: "2026年以降、受け入れ体制が整い次第" },
  { id: 2, department: "経営・管理", title: "経理・財務担当", status: "募集準備中", employment: "業務委託・パートタイム・将来的な正社員", compensation: "有償", location: "原則在宅・必要に応じて本部", skills: "会計の基礎知識、数字の管理、正確なデータ入力", welcome: "簿記、会計ソフト、財務分析、資金管理経験", projects: "本部、全事業部門", application: "経歴、資格、スキル、活動可能時間", process: "書類確認 → 面談 → スキル確認 → 条件合意", start: "2027年以降を目安" },
  { id: 3, department: "経営・管理", title: "法務・コンプライアンス担当", status: "将来募集予定", employment: "業務委託・専門家契約", compensation: "有償", location: "在宅・必要に応じて本部", skills: "契約書、規約、法令遵守に関する知識", welcome: "法務実務、知的財産、個人情報保護の経験", projects: "本部、SPDE、S-AIR、IGRA", application: "専門分野、資格、実務経験", process: "経歴確認 → 面談 → 業務範囲・契約条件の協議", start: "2027年以降" },
  { id: 4, department: "映像・エンターテインメント", title: "カメラマン・撮影スタッフ", status: "募集準備中", employment: "業務委託・プロジェクト単位の参加", compensation: "有償を原則とする", location: "撮影現場・在宅（素材管理など）", skills: "カメラ操作、構図、基本的な撮影技術", welcome: "映像照明、音声収録、ドローン撮影、取材経験", projects: "映像エンターテインメント、S-AIR、Project：TBL", application: "使用機材、撮影経験、ポートフォリオ", process: "作品確認 → 面談 → 撮影方針の説明 → 条件合意", start: "2026年以降" },
  { id: 5, department: "映像・エンターテインメント", title: "ビデオ・デザイン＆編集スタッフ", status: "募集準備中", employment: "業務委託・プロジェクト単位の参加", compensation: "有償を原則とする", location: "在宅・制作拠点", skills: "動画編集、映像構成、基本的なデザイン技術", welcome: "After Effects、Premiere Pro、DaVinci Resolve、Photoshop", projects: "映像エンターテインメント、S-AIR、Project：TBL、広報", application: "制作経験、使用ソフト、作品集", process: "作品確認 → 面談 → 制作内容の確認 → 条件合意", start: "2026年以降" },
  { id: 6, department: "映像・エンターテインメント", title: "企画・脚本・シナリオライター", status: "募集準備中", employment: "業務委託・プロジェクト単位", compensation: "有償を原則とする", location: "在宅・制作拠点", skills: "文章作成、ストーリー構成、企画立案", welcome: "世界観構築、ゲームシナリオ、映像脚本、演出経験", projects: "Project：TBL、映像エンターテインメント、ゲーム事業", application: "作品サンプル、得意分野、自己紹介", process: "作品確認 → 面談 → 企画方針の確認 → 条件合意", start: "2027年を目安" },
  { id: 7, department: "映像・エンターテインメント", title: "音楽・サウンドクリエイター", status: "将来募集予定", employment: "業務委託・プロジェクト単位", compensation: "有償を原則とする", location: "在宅・録音スタジオ", skills: "音楽制作、音声編集、基本的な音響知識", welcome: "作曲、編曲、ミキシング、マスタリング、効果音制作", projects: "S-AIR、映像エンターテインメント、ゲーム事業", application: "制作音源、使用機材・ソフト、制作経験", process: "音源確認 → 面談 → 制作内容の確認 → 条件合意", start: "2027年以降" },
  { id: 8, department: "ソフトウェア・技術開発", title: "ソフトウェアエンジニア", status: "募集準備中", employment: "業務委託・プロジェクト単位・将来的な正社員", compensation: "有償", location: "原則在宅・開発拠点", skills: "プログラミング、Git、ソフトウェア開発の基礎", welcome: "C、C++、Rust、Python、TypeScript、OS開発経験", projects: "HeraixOS_Kub、Heraix、IGRA、SPDE", application: "GitHub、制作物、使用言語、開発経験", process: "技術・作品確認 → 面談 → 技術確認 → 条件合意", start: "2027年を目安" },
  { id: 9, department: "ソフトウェア・技術開発", title: "OS・カーネル・ドライバ開発エンジニア", status: "将来募集予定", employment: "業務委託・専門開発契約", compensation: "有償", location: "在宅・開発拠点", skills: "OS内部構造、C言語、低レイヤー開発の知識", welcome: "seL4、Microkit、デバイスドライバ、ファイルシステム、ブートローダー", projects: "HeraixOS_Kub、Heraix Computer Science Department", application: "GitHub、技術実績、得意分野", process: "技術実績確認 → 面談 → 技術評価 → 条件合意", start: "2027〜2030年を目安" },
  { id: 10, department: "ソフトウェア・技術開発", title: "AI・機械学習エンジニア", status: "将来募集予定", employment: "業務委託・研究開発契約", compensation: "有償", location: "在宅・研究開発拠点", skills: "Python、AI・機械学習の基礎知識", welcome: "LLM、エージェント設計、API、分散処理、評価システム", projects: "Heraklion、SPDE、Heraix", application: "開発実績、研究内容、GitHub等", process: "実績確認 → 面談 → 技術評価 → 条件合意", start: "2028年以降を目安" },
  { id: 11, department: "ソフトウェア・技術開発", title: "ハードウェア・電子回路エンジニア", status: "将来募集予定", employment: "業務委託・プロジェクト単位", compensation: "有償", location: "開発拠点・在宅（業務内容による）", skills: "電子回路、基板、ハードウェア設計の基礎", welcome: "FPGA、組み込み開発、電源設計、PCB設計", projects: "IGRA、Heraix、ハードウェア事業", application: "制作物、回路設計経験、使用ツール", process: "実績確認 → 面談 → 技術確認 → 条件合意", start: "2028年以降を目安" },
  { id: 12, department: "品質管理・研究", title: "QA・テストエンジニア", status: "募集準備中", employment: "業務委託・プロジェクト単位", compensation: "有償を原則とする", location: "在宅・開発拠点", skills: "テスト実行、問題の再現、報告書作成", welcome: "自動テスト、デバッグ、OS・ゲームの検証経験", projects: "HeraixOS_Kub、IGRA、ソフトウェア事業", application: "テスト経験、PC環境、技術知識", process: "面談 → テスト課題 → 結果確認 → 条件合意", start: "2027年以降" },
  { id: 13, department: "品質管理・研究", title: "セキュリティエンジニア", status: "将来募集予定", employment: "業務委託・専門契約", compensation: "有償", location: "在宅・開発拠点", skills: "情報セキュリティ、脆弱性管理、リスク評価", welcome: "OSセキュリティ、ネットワーク、ペネトレーションテスト", projects: "HeraixOS_Kub、SPDE、S-AIR、IGRA", application: "技術実績、資格、専門分野", process: "経歴確認 → 面談 → 技術確認 → 条件合意", start: "2028年以降" },
  { id: 14, department: "広報・サービス運営", title: "広報・マーケティング担当", status: "募集準備中", employment: "業務委託・パートタイム", compensation: "有償を原則とする", location: "在宅・本部", skills: "文章作成、情報発信、基本的なPC操作", welcome: "SNS運用、SEO、広報、マーケティング", projects: "SQAHIA Digital本部、全事業", application: "運用経験、制作物、得意分野", process: "実績確認 → 面談 → 業務説明 → 条件合意", start: "2027年を目安" },
  { id: 15, department: "広報・サービス運営", title: "Webサイト・Webデザイナー", status: "募集準備中", employment: "業務委託・プロジェクト単位", compensation: "有償を原則とする", location: "在宅", skills: "HTML、CSS、Webデザインの基礎", welcome: "TypeScript、JavaScript、アクセシビリティ、UI/UX", projects: "SQAHIA Digital公式サイト、Heraix、各サービス", application: "ポートフォリオ、GitHub、制作実績", process: "作品確認 → 面談 → 制作内容確認 → 条件合意", start: "2027年を目安" },
  { id: 16, department: "広報・サービス運営", title: "カスタマーサポート・コミュニティ運営", status: "将来募集予定", employment: "パートタイム・業務委託", compensation: "有償", location: "原則在宅", skills: "丁寧な文章対応、問題整理、基本的なPC操作", welcome: "コミュニティ管理、英語、ゲーム・IT製品のサポート経験", projects: "S-AIR、IGRA、Heraix、Project：TBL", application: "自己紹介、対応経験、活動可能時間", process: "面談 → 対応方針の説明 → 条件合意", start: "各サービスの一般公開に合わせて" },
  { id: 17, department: "プロジェクト管理・制作統括", title: "プロジェクトマネージャー（PM）", status: "将来募集予定", employment: "業務委託・将来的な正社員", compensation: "有償", location: "在宅・本部・各Studio", skills: "スケジュール管理、進捗管理、チーム運営", welcome: "プロジェクト管理、組織運営、リスク管理", projects: "各Studio・Project", application: "管理経験、自己紹介、実績", process: "書類確認 → 面談 → 運営方針の確認 → 条件合意", start: "2028年以降" },
  { id: 18, department: "プロジェクト管理・制作統括", title: "プロデューサー・ディレクター", status: "将来募集予定", employment: "業務委託・プロジェクト単位", compensation: "有償", location: "本部・各Studio・在宅", skills: "企画立案、制作進行、演出・制作管理", welcome: "映像・ゲーム・音楽などの制作統括経験", projects: "映像エンターテインメント、Project：TBL、ゲーム事業", application: "企画書、制作実績、得意分野", process: "実績確認 → 面談 → 企画協議 → 条件合意", start: "2028年以降" },
  { id: 19, department: "Garage・協力者", title: "Garageメンバー", status: "制度準備中", employment: "プロジェクト単位の参加（契約形態は個別に決定）", compensation: "有償を基本方針とし、参加前に明示", location: "原則在宅・必要に応じて指定場所", skills: "特定分野への関心、協調性、継続的な参加意欲", welcome: "プログラミング、企画、デザイン、音楽、映像、調査など", projects: "Garageで採択された新規企画", application: "自己紹介、得意分野、参加可能時間、企画への関心", process: "応募 → 面談 → 企画説明 → 参加条件合意 → Garage参加", start: "2027年を目安" },
  { id: 20, department: "Garage・協力者", title: "翻訳・ローカライズスタッフ", status: "将来募集予定", employment: "業務委託・プロジェクト単位", compensation: "有償", location: "在宅", skills: "日本語・外国語の文章理解、翻訳能力", welcome: "英語、ゲーム翻訳、技術文書翻訳", projects: "Heraix、S-AIR、IGRA、Project：TBL", application: "対応言語、翻訳サンプル、経験", process: "翻訳実績確認 → 面談 → 翻訳テスト → 条件合意", start: "2028年以降" },
];
