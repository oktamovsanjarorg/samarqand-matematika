import { byDay, messageTime, type MessageView, type ThreadView } from "@samarqand/shared";
import { ArrowLeft, Phone } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useThread, useThreadActions } from "../../lib/messages";
import { StudentLink } from "../BackNav";
import { Button, ErrorState, SkeletonList } from "../ui";
import { Composer } from "./Composer";

function Who({ t }: { t: ThreadView }) {
  if (t.role === "STUDENT") return <>{t.students[0]?.groupName ?? "Guruhsiz"}</>;
  return (
    <>
      Ota-ona
      {t.students.map((s) => (
        <span key={s.userId}>
          {" · "}
          <StudentLink id={s.userId}>{s.name}</StudentLink>
          {s.groupName && ` (${s.groupName})`}
        </span>
      ))}
    </>
  );
}

function Header({ t }: { t: ThreadView }) {
  const { handled } = useThreadActions(t.userId);
  return (
    <header className="space-y-2 border-b border-hint/15 p-3">
      <div className="flex items-center gap-2">
        <Link
          to="/messages"
          aria-label="Suhbatlar roʻyxati"
          className="tap flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-link lg:hidden"
        >
          <ArrowLeft size={20} />
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-extrabold">
            {t.role === "STUDENT" ? <StudentLink id={t.userId}>{t.name}</StudentLink> : t.name}
          </h2>
          <p className="text-sm text-hint">
            <Who t={t} />
          </p>
        </div>
        {t.phone && (
          <a
            href={`tel:${t.phone}`}
            aria-label={`Qoʻngʻiroq: ${t.phone}`}
            title={t.phone}
            className="tap flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-link"
          >
            <Phone size={20} />
          </a>
        )}
      </div>
      {t.waiting > 0 && (
        <Button
          variant="secondary"
          className="w-full lg:w-auto"
          busy={handled.isPending}
          onClick={() => handled.mutate()}
        >
          Javob shart emas
        </Button>
      )}
      {handled.error && <p className="text-sm text-danger">{handled.error.message}</p>}
    </header>
  );
}

function Bubble({ m }: { m: MessageView }) {
  const out = m.direction === "OUT";
  return (
    <li className={`flex flex-col gap-0.5 ${out ? "items-end" : "items-start"}`}>
      <p
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 ${out ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-hint/10"}`}
      >
        {m.text}
      </p>
      <p className="text-xs text-hint">
        {out && m.author && `${m.author} · `}
        {messageTime(m.createdAt)}
        {out && !m.delivered && <span className="text-danger"> · botga yetmadi, ilovada koʻrinadi</span>}
      </p>
    </li>
  );
}

function Messages({ list }: { list: MessageView[] }) {
  const box = useRef<HTMLDivElement>(null);
  const lastId = list.at(-1)?.id;
  // Ochilganda va yangi xabarda oxiriga; fon yangilanishida o'zgarish bo'lmasa joyida qoladi
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lastId]);
  return (
    <div
      ref={box}
      tabIndex={0}
      role="log"
      aria-label="Xabarlar"
      className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3"
      data-testid="messages"
    >
      {list.length === 0 && (
        <p className="py-10 text-center text-sm text-hint">
          Hali xabar yoʻq. Yozganingiz bot orqali boradi va ilovada ham koʻrinadi.
        </p>
      )}
      {byDay(list, Date.now()).map((d) => (
        <section key={d.day} aria-label={d.day} className="space-y-2">
          <p className="text-center text-xs font-semibold text-hint">{d.day}</p>
          <ul className="space-y-2">
            {d.items.map((m) => (
              <Bubble key={m.id} m={m} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Bitta suhbat (T-359). Telefonda butun ekran: tepa va pastki panel orasida */
export function Thread({ userId }: { userId: string }) {
  const q = useThread(userId);
  if (q.isPending) return <SkeletonList />;
  if (!q.data) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  const t = q.data;
  return (
    <section
      aria-label={`Suhbat: ${t.name}`}
      className="card flex h-[calc(100dvh-10rem)] min-h-80 flex-col p-0 lg:h-full"
    >
      <Header t={t} />
      <Messages list={t.messages} />
      {t.reachable ? (
        <Composer userId={userId} />
      ) : (
        <p className="border-t border-hint/15 p-3 text-sm text-hint">
          Bu odam botga kirmagan yoki bloklangan: xabar yozib boʻlmaydi.
        </p>
      )}
    </section>
  );
}
