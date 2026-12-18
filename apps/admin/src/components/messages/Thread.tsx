import { messageDay, messageTime, type MessageView, type ThreadView } from "@samarqand/shared";
import { Avatar } from "@samarqand/ui";
import { ArrowLeft, CheckCheck, Phone, UserRound } from "lucide-react";
import { Fragment, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useThread, useThreadActions } from "../../lib/messages";
import { StudentLink } from "../BackNav";
import { ErrorState, SkeletonList } from "../ui";
import { Composer } from "./Composer";

const icon = "tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-brand";

function Who({ t }: { t: ThreadView }) {
  if (t.role === "STUDENT") return <>oʻquvchi · {t.students[0]?.groupName ?? "guruhsiz"}</>;
  return (
    <>
      {t.students.map((s, i) => (
        <span key={s.userId}>
          {i > 0 && ", "}
          <StudentLink id={s.userId}>{s.name}</StudentLink>
        </span>
      ))}{" "}
      ota-onasi
    </>
  );
}

function Header({ t }: { t: ThreadView }) {
  const student = t.students[0];
  return (
    <header className="flex min-h-row shrink-0 items-center gap-2.5 border-b border-line bg-surface px-3 py-1.5">
      <Link to="/messages" aria-label="Suhbatlar roʻyxati" className={`${icon} lg:hidden`}>
        <ArrowLeft size={20} />
      </Link>
      <Avatar id={t.userId} name={t.name} />
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-[650] leading-tight">{t.name}</h2>
        <p className="truncate text-sub text-hint">
          <Who t={t} />
        </p>
      </div>
      {t.phone && (
        <a href={`tel:${t.phone}`} aria-label={`Qoʻngʻiroq: ${t.phone}`} title={t.phone} className={icon}>
          <Phone size={20} />
        </a>
      )}
      {student && (
        <Link
          to={`/students/${student.userId}`}
          aria-label="Oʻquvchi sahifasi"
          title="Oʻquvchi sahifasi"
          className={icon}
        >
          <UserRound size={20} />
        </Link>
      )}
    </header>
  );
}

const CHIP =
  "tap inline-flex min-h-[38px] items-center rounded-full bg-soft px-[13px] text-sub font-semibold";

/** Javob maydoni ustidagi qisqa amallar (panel-12) */
function Actions({ t }: { t: ThreadView }) {
  const { handled } = useThreadActions(t.userId);
  const student = t.students[0];
  if (!t.waiting && !student) return null;
  return (
    <div className="flex shrink-0 flex-wrap gap-2 border-t border-line bg-section px-3 pt-2">
      {t.waiting > 0 && (
        <button type="button" className={CHIP} disabled={handled.isPending} onClick={() => handled.mutate()}>
          Javob shart emas
        </button>
      )}
      {student && (
        <Link to={`/students/${student.userId}?tab=attendance`} className={CHIP}>
          Davomatini koʻrish
        </Link>
      )}
    </div>
  );
}

const FAILED: Record<NonNullable<MessageView["kind"]>, string> = {
  text: "botga yetmadi, ilovada koʻrinadi · ",
  bot: "Telegramʼga yetmadi · ",
  event: "",
};

/** Pufak va vaqt rangi: kiruvchi, chiquvchi, bot yuborgani yoki yetmagan */
function tones(out: boolean, failed: boolean, bot: boolean): [string, string] {
  if (failed) return ["bg-danger/10 ring-1 ring-danger/30", "text-danger"];
  if (bot) return ["bg-soft", "text-hint"];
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
  const [tone, meta] = tones(out, failed, bot);
  return (
    <li className={`flex px-3 ${out ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[min(85%,560px)] rounded-2xl px-3 pb-1.5 pt-1.5 text-text shadow-sm ${tone} ${out ? "rounded-br-md" : "rounded-bl-md"}`}
      >
        {bot && <p className="text-cap text-hint">Bot yubordi</p>}
        {out && !bot && m.author && <p className="mb-0.5 text-cap text-chat-meta">{m.author}</p>}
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
      <Actions t={t} />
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
