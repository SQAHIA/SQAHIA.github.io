import { useEffect, useRef } from "react";

type Grecaptcha = { ready(callback: () => void): void; render(element: HTMLElement, options: Record<string, unknown>): number };
declare global { interface Window { grecaptcha?: Grecaptcha; onSairRecaptcha?: () => void } }

// reCAPTCHA v2（「私はロボットではありません」）。作り直すときは key を変える
export default function Recaptcha({ siteKey, onToken }: { siteKey: string; onToken: (token: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    const render = () => {
      if (!active || !box.current || box.current.childElementCount) return;
      window.grecaptcha?.render(box.current, { sitekey: siteKey, callback: onToken, "expired-callback": () => onToken("") });
    };
    if (window.grecaptcha) window.grecaptcha.ready(render);
    else {
      window.onSairRecaptcha = render;
      if (!document.getElementById("sair-recaptcha")) {
        const script = document.createElement("script");
        script.id = "sair-recaptcha";
        script.src = "https://www.google.com/recaptcha/api.js?onload=onSairRecaptcha&render=explicit";
        script.async = true;
        document.head.appendChild(script);
      }
    }
    return () => { active = false; };
  }, [siteKey, onToken]);
  return <div ref={box} />;
}
