import type { StartTutorInput } from "@samarqand/shared";
import { cx } from "@samarqand/ui";
import { Bot } from "lucide-react";
import { useRef, type RefObject } from "react";
import { tutorError, useTutor, type TutorDraft } from "../../lib/tutor";
import { COMPOSER_BAR } from "../PageScreen";
import { Messages } from "./Messages";
import { PromptChips } from "./PromptChips";
import { FOLLOW_UPS, type Starter } from "./prompts";
import { Starters } from "./Starters";
import { TutorComposer } from "./TutorComposer";

const INTRO: Record<StartTutorInput["mode"], string> = {
  PRACTICE: "Qayerda qiynalyapsan? Yordamchi javobni aytmaydi: ishora beradi, sen oʻzing yechasan.",
  REVIEW: "Xatoni birga koʻrib chiqamiz.",
  FREE: "Matematikadan savol yoz. Masala boʻlsa, avval oʻzing nima qilib koʻrganingni ayt.",
};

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

interface FooterProps {
  page: boolean;
  open: boolean;
  busy: boolean;
  started: boolean;
  remaining: number | undefined;
  pickRef: RefObject<HTMLInputElement>;
  onSend: (d: TutorDraft) => Promise<boolean>;
}

/** Yozish maydoni; panelda qolgan savollar ham (sahifada u sarlavhada turadi) */
function Footer(p: FooterProps) {
  return (
    <div className={p.page ? `-mx-4 ${COMPOSER_BAR}` : "space-y-3"}>
      {p.open && <TutorComposer busy={p.busy} started={p.started} pickRef={p.pickRef} onSend={p.onSend} />}
      {!p.page && p.remaining !== undefined && (
        <p className="text-sub text-hint">Bugun yana {p.remaining} ta savol berish mumkin</p>
      )}
    </div>
  );
}

function Intro({ mode }: { mode: Mode }) {
  return (
    <p className="flex items-start gap-2 text-sub text-hint">
      <Bot size={18} className="mt-0.5 shrink-0 text-brand" /> {INTRO[mode]}
    </p>
  );
}

interface Props {
  input: StartTutorInput;
  beforeSend?: () => Promise<void>;
  /** Berilsa alohida sahifa (T-354): yozish maydoni pastda turadi, bo'sh suhbatda shu takliflar chiqadi */
  starters?: Starter[];
}

type ChatState = ReturnType<typeof useChatState>;

interface BodyProps {
  mode: Mode;
  state: ChatState;
  starters?: Starter[];
  onPhoto: () => void;
  onPick: (text: string) => void;
}

/** Bo'sh suhbatda nimadan boshlash, javobdan keyin qanday davom etish (T-354) */
function Suggest({ mode, state, starters, onPhoto, onPick }: BodyProps) {
  if (!state.open || state.send.isPending) return null;
  if (state.messages.length > 0)
    return <PromptChips items={FOLLOW_UPS[mode]} label="Davom etish" onPick={onPick} />;
  return starters ? <Starters items={starters} onPhoto={onPhoto} onPick={onPick} /> : null;
}

/** Suhbatning o'zi: kirish matni, xabarlar va takliflar */
function Body(p: BodyProps) {
  const { chat, send, error, open, messages } = p.state;
  const page = !!p.starters;
  const started = messages.length > 0;
  // Takliflar ro'yxati yozish maydoniga yopishib turadi
  const flush = open && !started && !send.isPending;
  return (
    <div className={page ? cx("flex flex-1 flex-col gap-3 px-4", !flush && "pb-3") : "space-y-3"}>
      {!(page && started) && <Intro mode={p.mode} />}
      {chat.isPending && <div className="skeleton h-16" aria-busy="true" />}
      {chat.data && (
        <Messages items={messages} pending={send.isPending ? send.variables : null} page={page} />
      )}
      {error && (
        <p className="text-sub text-danger" role="alert">
          {error.text}
        </p>
      )}
      <Suggest {...p} />
    </div>
  );
}

/**
 * Yordamchi bilan suhbat (PLAN §7). Rejim va kontekstni server belgilaydi;
 * beforeSend: mashqda yozilayotgan javob avval saqlanadi (yordamchi uni ko'rsin).
 */
export function TutorChat({ input, beforeSend, starters }: Props) {
  const state = useChatState(input);
  const pickRef = useRef<HTMLInputElement>(null);
  const page = !!starters;
  const onSend = async (d: TutorDraft) => {
    await beforeSend?.().catch(() => undefined);
    return state.send.mutateAsync(d).then(
      () => true,
      () => false,
    );
  };

  return (
    <div className={page ? "flex flex-1 flex-col" : "space-y-3"} data-testid="tutor">
      <Body
        mode={input.mode}
        state={state}
        starters={starters}
        onPhoto={() => pickRef.current?.click()}
        onPick={(text) => void onSend({ text, file: null })}
      />
      <Footer
        page={page}
        open={state.open}
        busy={state.send.isPending}
        started={state.messages.length > 0}
        remaining={state.remaining}
        pickRef={pickRef}
        onSend={onSend}
      />
    </div>
  );
}
