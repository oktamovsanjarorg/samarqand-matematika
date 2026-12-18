import { textParts } from "@samarqand/shared";
import { useEffect, useState } from "react";
import { ProtectedImage } from "../ProtectedImage";
import type { Draft } from "./draft";

/** Matn botdagi kabi: qalin, kursiv va ism bilan */
export function RichText({ text, name }: { text: string; name: string }) {
  return (
    <p className="whitespace-pre-wrap break-words">
      {textParts(text, name).map((p, i) => (
        <span key={i} className={`${p.bold ? "font-bold" : ""} ${p.italic ? "italic" : ""}`}>
          {p.text}
        </span>
      ))}
    </p>
  );
}

/** Telegram'da qanday ko'rinishi (T-363). Ism o'rnida namuna */
export function Preview({ d }: { d: Draft }) {
  // Har harfda emas, yozish to'xtaganda ekran o'quvchi aytadi
  const [shown, setShown] = useState(d.text);
  useEffect(() => {
    const t = setTimeout(() => setShown(d.text), 150);
    return () => clearTimeout(t);
  }, [d.text]);
  if (!shown.trim() && !d.photo) return null;
  return (
    <section
      aria-label="Telegramʼda koʻrinishi"
      className="chat-wall space-y-1 px-4 py-3 md:rounded-block"
      data-testid="broadcast-preview"
    >
      <p className="text-xs font-semibold text-text">Telegramʼda shunday koʻrinadi</p>
      <div className="w-fit max-w-full space-y-2 rounded-2xl rounded-bl-md bg-chat-in p-3 text-sm sm:max-w-md">
        {d.photo && <ProtectedImage path={`/admin/broadcast/photo/${d.photo}`} alt="Eʼlon rasmi" />}
        <p className="font-bold">📢 Ustozdan eʼlon</p>
        <RichText text={shown} name="Ism Familiya" />
        {d.appButton && (
          <p className="rounded-lg bg-brand/10 py-2 text-center font-semibold text-brand">
            📐 Ilovani ochish
          </p>
        )}
      </div>
    </section>
  );
}
