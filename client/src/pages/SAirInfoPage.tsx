import { useEffect } from "react";
import { usePages } from "@/lib/pages";

export default function SAirInfoPage() {
  const { pages } = usePages();
  useEffect(() => { document.getElementById(window.location.hash.slice(1))?.scrollIntoView(); }, [pages]);
  return <main className="min-h-screen bg-[#07101c] px-5 py-10 text-white"><div className="mx-auto max-w-2xl"><a href="/s-air" className="underline">← S-AIRへ戻る</a>
    {(["terms", "operator", "guide"] as const).map(key => <section key={key} id={key} className="mt-10"><h2 className="text-2xl font-bold">{pages[key].title}</h2><p className="mt-4 whitespace-pre-wrap leading-8 text-white/75">{pages[key].body}</p></section>)}</div></main>;
}
