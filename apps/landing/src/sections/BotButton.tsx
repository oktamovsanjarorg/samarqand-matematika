import { Send } from "lucide-react";
import { APP_URL } from "../content";

/** Bot havolasi main.ts'da qo'yiladi (data-bot); skriptsiz ilova manzili ochiladi */
export function BotButton(props: { inverse?: boolean; short?: string; className?: string }) {
  const tone = props.inverse ? "bg-section text-brand" : "bg-brand text-white";
  return (
    <a href={`${APP_URL}/`} data-bot="" className={`btn ${tone} ${props.className ?? ""}`}>
      <Send size={19} aria-hidden />
      {props.short ? (
        <>
          <span className="md:hidden">{props.short}</span>
          <span className="hidden md:inline">Telegramʼda ochish</span>
        </>
      ) : (
        "Telegramʼda ochish"
      )}
    </a>
  );
}
