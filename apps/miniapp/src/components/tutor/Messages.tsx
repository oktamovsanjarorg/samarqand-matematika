import { messageTime, type TutorMessageView } from "@samarqand/shared";
import { cx } from "@samarqand/ui";
import { Fragment, useEffect, useRef, useState } from "react";
import { usePhotoUrl } from "../../lib/photos";
import type { TutorDraft } from "../../lib/tutor";
import { ImageViewer } from "../ImageViewer";
import { MathText } from "../MathText";

/** O'quvchi yuborgan rasm (T-171): bosilsa to'liq ekranda ochiladi (T-356) */
function SentPhoto({ id }: { id: string }) {
  const url = usePhotoUrl(id, `/tutor/photos/${id}`);
  const [open, setOpen] = useState(false);
  if (!url) return <div className="skeleton h-32 w-32 rounded-xl" />;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Rasmni kattalashtirish"
        className="block"
      >
        <img
          src={url}
          alt="Yuborilgan rasm"
          className="max-h-56 rounded-ctl object-contain"
          data-testid="tutor-photo"
        />
      </button>
      {open && (
        <ImageViewer title="Yuborilgan rasm" onClose={() => setOpen(false)}>
          <img src={url} alt="" className="block w-full" />
        </ImageViewer>
      )}
    </>
  );
}

type BubbleData = Pick<TutorMessageView, "role" | "text" | "photoId"> & { createdAt?: string };

function Bubble({ m, page }: { m: BubbleData; page: boolean }) {
  const mine = m.role === "USER";
  const time = m.createdAt && (
    <span className="block text-right text-nav font-normal text-chat-meta">{messageTime(m.createdAt)}</span>
  );
  return (
    <li
      data-testid={mine ? undefined : "tutor-reply"}
      className={cx(
        "rounded-2xl px-3 py-2",
        mine ? "ml-auto max-w-[85%] rounded-br-md bg-chat-out" : "mr-auto max-w-[92%] rounded-bl-md",
        // Savol ostidagi panel oq blokda turadi: javob pufagi ko'rinishi uchun och fon
        !mine && (page ? "bg-section" : "bg-soft"),
      )}
    >
      {m.photoId && <SentPhoto id={m.photoId} />}
      {mine ? (
        m.text && <span className="block whitespace-pre-wrap break-words">{m.text}</span>
      ) : (
        <MathText text={m.text} rich />
      )}
      {time}
    </li>
  );
}

/**
 * Oxirgi savol ekran tepasiga chiqadi: javob boshidan o'qiladi. Savol ostidagi panelda (mavzu testi)
 * ochilishning o'zida sahifa siljimaydi, faqat yangi xabarda.
 */
export function Messages(p: { items: TutorMessageView[]; pending: TutorDraft | null; page: boolean }) {
  const { items, pending, page } = p;
  const asked = useRef<HTMLLIElement>(null);
  const sending = useRef<HTMLLIElement>(null);
  const seen = useRef(page ? 0 : items.length);
  const lastAsked = items.map((m) => m.role).lastIndexOf("USER");
  useEffect(() => {
    if (pending) sending.current?.scrollIntoView({ block: "center" });
    else if (items.length > seen.current) asked.current?.scrollIntoView({ block: "start" });
    seen.current = items.length;
  }, [items.length, pending]);
  return (
    <ul className="flex flex-col gap-2">
      {items.map((m, i) => (
        <Fragment key={m.id}>
          {i === lastAsked && <li ref={asked} aria-hidden className="scroll-mt-2" />}
          <Bubble m={m} page={page} />
        </Fragment>
      ))}
      {pending !== null && (
        <>
          <Bubble
            page={page}
            m={{
              role: "USER",
              text: pending.text || (pending.file ? "📷 Rasm yuborilmoqda" : ""),
              photoId: null,
            }}
          />
          <li ref={sending} className="text-sub text-hint" aria-live="polite">
            Yordamchi yozmoqda…
          </li>
        </>
      )}
    </ul>
  );
}
