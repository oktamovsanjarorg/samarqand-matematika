import type { StartTutorInput, TutorMessageView } from "@samarqand/shared";
import { Bot } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { usePhotoUrl } from "../../lib/photos";
import { tutorError, useTutor, type TutorDraft } from "../../lib/tutor";
import { ImageViewer } from "../ImageViewer";
import { MathText } from "../MathText";
import { PromptChips } from "./PromptChips";
import { FOLLOW_UPS } from "./prompts";
import { TutorComposer } from "./TutorComposer";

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
          className="max-h-56 rounded-xl object-contain"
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

function Bubble({ m }: { m: Pick<TutorMessageView, "role" | "text" | "photoId"> }) {
  if (m.role === "USER")
    return (
      <li className="ml-auto flex max-w-[85%] flex-col items-end gap-1">
        {m.photoId && <SentPhoto id={m.photoId} />}
        {m.text && (
          <span className="whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand px-3 py-2 text-white">
            {m.text}
          </span>
        )}
      </li>
    );
  return (
    <li className="max-w-[92%] rounded-2xl rounded-bl-md bg-hint/10 px-3 py-2" data-testid="tutor-reply">
      <MathText text={m.text} rich />
    </li>
  );
}

const INTRO: Record<StartTutorInput["mode"], string> = {
  PRACTICE: "Qayerda qiynalyapsan? Yordamchi javobni aytmaydi: ishora beradi, sen oʻzing yechasan.",
  REVIEW: "Xatoni birga koʻrib chiqamiz.",
  FREE: "Matematikadan savol yoz. Masala boʻlsa, avval oʻzing nima qilib koʻrganingni ayt.",
};

/**
 * Oxirgi savol ekran tepasiga chiqadi: javob boshidan o'qiladi. Savol ostidagi panelda (mavzu testi)
 * ochilishning o'zida sahifa siljimaydi, faqat yangi xabarda.
 */
function Messages(p: { items: TutorMessageView[]; pending: TutorDraft | null; page: boolean }) {
  const { items, pending } = p;
  const asked = useRef<HTMLLIElement>(null);
  const sending = useRef<HTMLLIElement>(null);
  const seen = useRef(p.page ? 0 : items.length);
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
          <Bubble m={m} />
        </Fragment>
      ))}
      {pending !== null && (
        <>
          <Bubble
            m={{
              role: "USER",
              text: pending.text || (pending.file ? "📷 Rasm yuborilmoqda" : ""),
              photoId: null,
            }}
          />
          <li ref={sending} className="text-sm text-hint" aria-live="polite">
            Yordamchi yozmoqda…
          </li>
        </>
      )}
    </ul>
  );
}

/** Xabarlar, xato matni va yozish ochiqmi (limit tugasa yoki savol yopiq bo'lsa yopiladi) */
function useChatState(input: StartTutorInput) {
  const { chat, send } = useTutor(input);
  const failure = chat.error ?? send.error;
  const error = failure ? tutorError(failure) : null;
  const remaining = chat.data?.remaining;
  const open = remaining !== undefined && remaining > 0 && !error?.closed;
  return { chat, send, error, remaining, open, messages: chat.data?.messages ?? [] };
}

type Mode = StartTutorInput["mode"];

/** Takliflar: bo'sh suhbatda nimadan boshlash, javobdan keyin qanday davom etish (T-354) */
function Chips(p: { mode: Mode; started: boolean; starters?: string[]; onPick: (text: string) => void }) {
  const items = p.started ? FOLLOW_UPS[p.mode] : (p.starters ?? []);
  if (!items.length) return null;
  return (
    <PromptChips items={items} label={p.started ? "Davom etish" : "Nimadan boshlaymiz"} onPick={p.onPick} />
  );
}

interface FooterProps {
  page: boolean;
  open: boolean;
  busy: boolean;
  remaining: number | undefined;
  onSend: (d: TutorDraft) => Promise<boolean>;
}

/** Yozish maydoni va qolgan savollar; alohida sahifada ekran pastida qotib turadi */
function Footer(p: FooterProps) {
  const pinned = "sticky -bottom-4 -mx-4 -mb-4 mt-auto space-y-1 bg-surface px-4 py-3";
  return (
    <div className={p.page ? pinned : "space-y-3"}>
      {p.open && <TutorComposer busy={p.busy} onSend={p.onSend} />}
      {p.remaining !== undefined && (
        <p className="text-xs text-hint">Bugun yana {p.remaining} ta savol berish mumkin</p>
      )}
    </div>
  );
}

function Intro({ mode }: { mode: Mode }) {
  return (
    <p className="flex items-start gap-2 text-sm text-hint">
      <Bot size={18} className="mt-0.5 shrink-0 text-brand" /> {INTRO[mode]}
    </p>
  );
}

interface Props {
  input: StartTutorInput;
  beforeSend?: () => Promise<void>;
  /** Berilsa alohida sahifa (T-354): yozish maydoni pastda turadi, bo'sh suhbatda shu takliflar chiqadi */
  starters?: string[];
}

/**
 * Yordamchi bilan suhbat (PLAN §7). Rejim va kontekstni server belgilaydi;
 * beforeSend: mashqda yozilayotgan javob avval saqlanadi (yordamchi uni ko'rsin).
 */
export function TutorChat({ input, beforeSend, starters }: Props) {
  const { chat, send, error, remaining, open, messages } = useChatState(input);
  const page = !!starters;
  const started = messages.length > 0;
  const busy = send.isPending;
  const onSend = async (d: TutorDraft) => {
    await beforeSend?.().catch(() => undefined);
    return send.mutateAsync(d).then(
      () => true,
      () => false,
    );
  };

  return (
    <div className={page ? "flex flex-1 flex-col gap-3" : "space-y-3"} data-testid="tutor">
      {!(page && started) && <Intro mode={input.mode} />}
      {chat.isPending && <div className="skeleton h-16" aria-busy="true" />}
      {chat.data && <Messages items={messages} pending={busy ? send.variables : null} page={page} />}
      {open && !busy && (
        <Chips
          mode={input.mode}
          started={started}
          starters={starters}
          onPick={(text) => void onSend({ text, file: null })}
        />
      )}
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error.text}
        </p>
      )}
      <Footer page={page} open={open} busy={busy} remaining={remaining} onSend={onSend} />
    </div>
  );
}
