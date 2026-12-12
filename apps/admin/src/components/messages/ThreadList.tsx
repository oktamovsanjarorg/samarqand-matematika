import type { ThreadFilter, ThreadRow } from "@samarqand/shared";
import { PenSquare, Search, X } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Link } from "react-router-dom";
import { useThreads } from "../../lib/messages";
import { ErrorState, SkeletonList } from "../ui";
import { NewChat } from "./NewChat";
import { listTime, TgAvatar } from "./tg";

/** Kimligi: ota-onada farzandlari, o'quvchida guruhi */
export function whoIs(t: Pick<ThreadRow, "role" | "students">): string {
  const groups = [...new Set(t.students.flatMap((s) => (s.groupName ? [s.groupName] : [])))].join(", ");
  if (t.role === "STUDENT") return groups || "Guruhsiz";
  const kids = t.students.map((s) => s.name).join(", ");
  return ["Ota-ona", kids, groups].filter(Boolean).join(" · ");
}

const FILTERS: [ThreadFilter, string][] = [
  ["all", "Hammasi"],
  ["waiting", "Javob kutmoqda"],
  ["problems", "Muammolar"],
];

function Badges({ t, on }: { t: ThreadRow; on: boolean }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      {t.problem && (
        <span
          className="grid h-5 w-5 place-items-center rounded-full bg-danger text-[11px] font-bold text-white"
          aria-label="Xabar yetmagan"
          title="Oxirgi javob Telegram'ga yetmagan"
        >
          !
        </span>
      )}
      {t.waiting > 0 && (
        <span
          className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${on ? "bg-section text-brand" : "bg-brand text-white"}`}
          aria-label={`${t.waiting} ta javobsiz xabar`}
        >
          {t.waiting}
        </span>
      )}
    </span>
  );
}

function Row({ t, active }: { t: ThreadRow; active: boolean }) {
  const soft = active ? "text-white/90" : "text-hint";
  return (
    <li>
      <Link
        to={`/messages/${t.userId}`}
        aria-current={active ? "page" : undefined}
        data-testid="thread-row"
        className={`flex items-center gap-3 px-3 py-2 ${active ? "bg-brand text-white" : "hover:bg-hint/10"}`}
      >
        <TgAvatar id={t.userId} name={t.name} size={50} />
        <span className="min-w-0 flex-1 py-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate font-semibold">{t.name}</span>
            <span className={`shrink-0 text-xs ${soft}`}>{listTime(t.lastAt)}</span>
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className={`truncate text-sm ${t.waiting && !active ? "font-semibold text-text" : soft}`}>
              {t.lastDirection === "OUT" && t.lastKind === "text" && "Siz: "}
              {t.lastText}
            </span>
            <Badges t={t} on={active} />
          </span>
          <span className={`block truncate text-xs ${soft}`}>{whoIs(t)}</span>
        </span>
      </Link>
    </li>
  );
}

function empty(filter: ThreadFilter, q: string) {
  if (q) return "Topilmadi. Ism, farzand ismi yoki telefonni tekshiring";
  if (filter === "waiting") return "Hammasiga javob berilgan";
  if (filter === "problems") return "Muammo yoʻq: hamma javob yetib borgan";
  return "Xabarlar hali yoʻq. Oʻzingiz boshlash uchun oʻquvchi sahifasida «Xabar yozish»ni bosing";
}

function Filters({ value, onChange }: { value: ThreadFilter; onChange: (f: ThreadFilter) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-hint/15 px-3">
      {FILTERS.map(([k, label]) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className={`shrink-0 border-b-2 px-2.5 pb-2 pt-1 text-sm font-semibold ${value === k ? "border-brand text-brand" : "border-transparent text-hint"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Chap panel (T-359, T-380): suhbatlar Telegram kabi; javob kutayotganlar birinchi */
export function ThreadList({ activeId }: { activeId?: string }) {
  const [filter, setFilter] = useState<ThreadFilter>("all");
  const [text, setText] = useState("");
  const q = useDeferredValue(text.trim());
  const list = useThreads(filter, q);
  const [compose, setCompose] = useState(false);
  if (compose) return <NewChat onClose={() => setCompose(false)} />;
  return (
    <div className="flex h-full min-h-0 flex-col bg-section">
      <div className="flex items-center gap-2 px-3 pb-2 pt-3">
        <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-hint/10 px-3.5 text-hint">
          <Search size={17} aria-hidden="true" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Qidirish"
            placeholder="Ism, farzand yoki telefon"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-hint"
          />
          {text && (
            <button type="button" aria-label="Tozalash" onClick={() => setText("")} className="tap">
              <X size={16} />
            </button>
          )}
        </label>
        <button
          type="button"
          onClick={() => setCompose(true)}
          aria-label="Yangi xabar"
          title="Yangi xabar"
          className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-brand hover:bg-hint/10"
        >
          <PenSquare size={20} />
        </button>
      </div>
      <Filters value={filter} onChange={setFilter} />
      {list.isPending && <SkeletonList />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && <p className="p-6 text-center text-sm text-hint">{empty(filter, q)}</p>}
      {!!list.data?.length && (
        <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="Suhbatlar">
          {list.data.map((t) => (
            <Row key={t.userId} t={t} active={t.userId === activeId} />
          ))}
        </ul>
      )}
    </div>
  );
}
