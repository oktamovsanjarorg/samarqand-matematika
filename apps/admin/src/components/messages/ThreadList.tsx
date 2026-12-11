import { messageDay, messageTime, type ThreadFilter, type ThreadRow } from "@samarqand/shared";
import { useDeferredValue, useState } from "react";
import { Link } from "react-router-dom";
import { useThreads } from "../../lib/messages";
import { SearchBox } from "../SearchBox";
import { Avatar, Chip, EmptyState, ErrorState, SkeletonList } from "../ui";

/** Kimligi: ota-onada farzandlari, o'quvchida guruhi */
export function whoIs(t: Pick<ThreadRow, "role" | "students">): string {
  const groups = [...new Set(t.students.flatMap((s) => (s.groupName ? [s.groupName] : [])))].join(", ");
  if (t.role === "STUDENT") return groups || "Guruhsiz";
  const kids = t.students.map((s) => s.name).join(", ");
  return ["Ota-ona", kids, groups].filter(Boolean).join(" · ");
}

function Row({ t, active }: { t: ThreadRow; active: boolean }) {
  const day = messageDay(t.lastAt, Date.now());
  return (
    <li>
      <Link
        to={`/messages/${t.userId}`}
        aria-current={active ? "page" : undefined}
        data-testid="thread-row"
        className={`tap flex items-center gap-3 rounded-xl p-3 ${active ? "bg-brand/10" : "hover:bg-hint/10"}`}
      >
        <Avatar name={t.name} />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate font-bold">{t.name}</span>
            <span className="shrink-0 text-xs text-hint">
              {day === "Bugun" ? messageTime(t.lastAt) : day}
            </span>
          </p>
          <p className="truncate text-xs text-hint">{whoIs(t)}</p>
          <p className="flex items-center gap-2 text-sm">
            <span className={`min-w-0 flex-1 truncate ${t.waiting ? "font-semibold" : "text-hint"}`}>
              {t.lastDirection === "OUT" && "Siz: "}
              {t.lastText}
            </span>
            {t.waiting > 0 && (
              <span
                className="shrink-0 rounded-full bg-danger px-2 text-xs font-bold leading-5 text-white tabular-nums"
                aria-label={`${t.waiting} ta javobsiz xabar`}
              >
                {t.waiting}
              </span>
            )}
          </p>
        </div>
      </Link>
    </li>
  );
}

function empty(filter: ThreadFilter, q: string) {
  if (q) return <EmptyState title="Topilmadi" hint="Ism, farzand ismi yoki telefon raqamini tekshiring" />;
  if (filter === "waiting") return <EmptyState title="Javob kutayotgan xabar yoʻq" />;
  return (
    <EmptyState
      title="Xabarlar hali yoʻq"
      hint="Oʻquvchi va ota-onalar yozsa, shu yerda chiqadi. Oʻzingiz boshlash uchun oʻquvchi sahifasida «Xabar yozish»ni bosing"
    />
  );
}

/** Suhbatlar ro'yxati (T-359): javob kutayotganlar birinchi */
export function ThreadList({ activeId }: { activeId?: string }) {
  const [filter, setFilter] = useState<ThreadFilter>("all");
  const [text, setText] = useState("");
  const q = useDeferredValue(text.trim());
  const list = useThreads(filter, q);
  return (
    <div className="flex min-h-0 flex-col gap-3 lg:h-full">
      <SearchBox value={text} onChange={setText} placeholder="Ism, farzand yoki telefon" />
      <div className="flex gap-2">
        <Chip on={filter === "all"} onClick={() => setFilter("all")}>
          Hammasi
        </Chip>
        <Chip on={filter === "waiting"} onClick={() => setFilter("waiting")}>
          Javob kutmoqda
        </Chip>
      </div>
      {list.isPending && <SkeletonList />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && empty(filter, q)}
      {!!list.data?.length && (
        <ul className="card min-h-0 space-y-1 p-2 lg:overflow-y-auto" aria-label="Suhbatlar">
          {list.data.map((t) => (
            <Row key={t.userId} t={t} active={t.userId === activeId} />
          ))}
        </ul>
      )}
    </div>
  );
}
