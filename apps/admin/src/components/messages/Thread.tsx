import { messageDay, messageTime, type MessageView, type ThreadView } from "@samarqand/shared";
import { ArrowLeft, Check, CheckCheck, Phone, UserRound } from "lucide-react";
import { Fragment, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useThread, useThreadActions } from "../../lib/messages";
import { StudentLink } from "../BackNav";
import { ErrorState, SkeletonList } from "../ui";
import { Composer } from "./Composer";
import { TgAvatar } from "./tg";

const icon = "tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-hint hover:bg-hint/10";

function Who({ t }: { t: ThreadView }) {
  if (t.role === "STUDENT") return <>oʻquvchi · {t.students[0]?.groupName ?? "guruhsiz"}</>;
  return (
    <>
      ota-ona
      {t.students.map((s) => (
        <span key={s.userId}>
          {" · "}
          <StudentLink id={s.userId}>{s.name}</StudentLink>
        </span>
      ))}
    </>
  );
}

function Header({ t }: { t: ThreadView }) {
  const { handled } = useThreadActions(t.userId);
  const student = t.students[0];
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-hint/15 bg-section px-2 sm:gap-3 sm:px-4">
      <Link to="/messages" aria-label="Suhbatlar roʻyxati" className={`${icon} lg:hidden`}>
        <ArrowLeft size={20} />
      </Link>
      <TgAvatar id={t.userId} name={t.name} size={40} />
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-semibold leading-tight">{t.name}</h2>
        <p className="truncate text-[13px] text-hint">
          <Who t={t} />
        </p>
      </div>
      {t.waiting > 0 && (
        <button
          type="button"
          onClick={() => handled.mutate()}
          disabled={handled.isPending}
          aria-label="Javob shart emas"
          title="Javob shart emas"
          className="tap flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-semibold text-hint hover:bg-hint/10"
        >
          <Check size={16} aria-hidden="true" /> <span className="hidden sm:inline">Javob shart emas</span>
        </button>
      )}
      {t.phone && (
        <a href={`tel:${t.phone}`} aria-label={`Qoʻngʻiroq: ${t.phone}`} title={t.phone} className={icon}>
          <Phone size={19} />
        </a>
      )}
      {student && (
        <Link
          to={`/students/${student.userId}`}
          aria-label="Oʻquvchi sahifasi"
          title="Oʻquvchi sahifasi"
          className={icon}
        >
          <UserRound size={19} />
        </Link>
      )}
    </header>
  );
}

const FAILED: Record<NonNullable<MessageView["kind"]>, string> = {
  text: "botga yetmadi, ilovada koʻrinadi · ",
  bot: "Telegramʼga yetmadi · ",
  event: "",
};

/** Pufak va vaqt rangi: kiruvchi, chiquvchi yoki yetmagan */
function tones(out: boolean, failed: boolean): [string, string] {
  if (failed) return ["bg-danger/10 ring-1 ring-danger/30", "text-danger"];
  return out ? ["bg-chat-out", "text-chat-meta"] : ["bg-chat-in", "text-hint"];
}

/** Pufak ostidagi vaqt, ✓✓ yoki "yetmadi" */
function Meta({ m, failed, tone }: { m: MessageView; failed: boolean; tone: string }) {
  return (
    <p className={`-mb-0.5 mt-0.5 flex items-center justify-end gap-1 text-[11px] ${tone}`}>
      {failed && FAILED[m.kind ?? "text"]}
      {messageTime(m.createdAt)}
      {m.direction === "OUT" && !failed && <CheckCheck size={14} aria-label="yetkazildi" />}
    </p>
  );
}

function Bubble({ m }: { m: MessageView }) {
  const out = m.direction === "OUT";
  const failed = out && !m.delivered;
  const bot = m.kind === "bot";
  const [tone, meta] = tones(out, failed);
  return (
    <li className={`flex px-3 ${out ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[min(85%,560px)] rounded-2xl px-3 pb-1.5 pt-1.5 text-text shadow-sm ${tone} ${out ? "rounded-br-md" : "rounded-bl-md"}`}
      >
        {out && (m.author || bot) && (
          <p className="mb-0.5 text-xs font-semibold text-chat-meta">{bot ? "🤖 Bot" : m.author}</p>
        )}
        <p className={`whitespace-pre-wrap break-words leading-snug ${bot ? "text-sm" : "text-[15px]"}`}>
          {m.text}
        </p>
        <Meta m={m} failed={failed} tone={meta} />
      </div>
    </li>
  );
}

/** T-382: ilovadagi ish (test, chek, ota-ona ulanishi): Telegram "xizmat xabari" kabi markazda */
function Service({ m }: { m: MessageView }) {
  return (
    <li className="flex justify-center px-6">
      <span
        className={`max-w-full rounded-2xl px-3 py-1 text-center text-[13px] leading-snug text-white ${m.problem ? "bg-danger" : "bg-text/50"}`}
      >
        {m.text}{" "}
        <span className="whitespace-nowrap text-[11px] text-white/85">· {messageTime(m.createdAt)}</span>
      </span>
    </li>
  );
}

function Messages({ list }: { list: MessageView[] }) {
  const end = useRef<HTMLDivElement>(null);
  const lastId = list.at(-1)?.id;
  // Ochilganda va yangi xabarda oxiriga; jingalak qavs: scrollIntoView qiymat qaytarsa tozalash deb olinmasin
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lastId]);
  const now = Date.now();
  return (
    <div
      tabIndex={0}
      role="log"
      aria-label="Xabarlar"
      className="chat-wall min-h-0 flex-1 overflow-y-auto py-3"
      data-testid="messages"
    >
      {/* Bot xabarlari va ilovadagi ishlar bo'lsa ham: odam bilan yozishma hali yo'q */}
      {!list.some((m) => (m.kind ?? "text") === "text") && (
        <p className="mx-auto w-fit rounded-full bg-text/25 px-4 py-1.5 text-center text-sm text-white">
          Hali yozishma yoʻq. Yozganingiz bot orqali boradi.
        </p>
      )}
      <ul className="space-y-1.5">
        {list.map((m, i) => {
          const day = messageDay(m.createdAt, now);
          const prev = list[i - 1];
          return (
            <Fragment key={m.id}>
              {(!prev || messageDay(prev.createdAt, now) !== day) && (
                <li className="flex justify-center py-2">
                  <span className="rounded-full bg-text/40 px-3 py-0.5 text-[13px] font-medium text-white">
                    {day}
                  </span>
                </li>
              )}
              {m.kind === "event" ? <Service m={m} /> : <Bubble m={m} />}
            </Fragment>
          );
        })}
      </ul>
      <div ref={end} />
    </div>
  );
}

/** Bitta suhbat (T-359, T-380): Telegram kabi, ustoz go'yo botning o'zi */
export function Thread({ userId }: { userId: string }) {
  const q = useThread(userId);
  if (q.isPending) return <SkeletonList />;
  if (!q.data) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  const t = q.data;
  return (
    <section aria-label={`Suhbat: ${t.name}`} className="flex h-full min-h-0 flex-col">
      <Header t={t} />
      <Messages list={t.messages} />
      {t.reachable ? (
        <Composer userId={userId} />
      ) : (
        <p className="shrink-0 border-t border-hint/15 bg-section px-4 py-3 text-center text-sm text-hint">
          Bu odam botga kirmagan yoki bloklangan: xabar yozib boʻlmaydi.
        </p>
      )}
    </section>
  );
}
