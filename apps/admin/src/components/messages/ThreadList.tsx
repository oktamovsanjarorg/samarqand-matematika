import type { ThreadFilter, ThreadRow } from "@samarqand/shared";
import { Avatar, Count, IconButton, Segment } from "@samarqand/ui";
import { Search, SquarePen, X } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Link } from "react-router-dom";
import { useThreads } from "../../lib/messages";
import { ErrorState, SkeletonList } from "../ui";
import { NewChat } from "./NewChat";
import { listTime } from "./time";

/** Kimligi: ota-onada farzandlari, o'quvchida guruhi */
export function whoIs(t: Pick<ThreadRow, "role" | "students">): string {
  const groups = [...new Set(t.students.flatMap((s) => (s.groupName ? [s.groupName] : [])))].join(", ");
  if (t.role === "STUDENT") return groups || "Guruhsiz";
  const kids = t.students.map((s) => s.name).join(", ");
  return ["Ota-ona", kids, groups].filter(Boolean).join(" · ");
}

function Badges({ t }: { t: ThreadRow }) {
  return (
    <span className="flex h-[19px] shrink-0 items-center justify-end gap-1">
      {t.problem && (
        <span
          className="grid h-[19px] w-[19px] place-items-center rounded-full border-2 border-danger text-nav font-bold text-danger"
          aria-label="Xabar yetmagan"
          title="Oxirgi javob Telegram'ga yetmagan"
        >
          !
        </span>
      )}
      {t.waiting > 0 && (
        <span aria-label={`${t.waiting} ta javobsiz xabar`}>
          <Count n={t.waiting} />
        </span>
      )}
    </span>
  );
}

/** Ikkinchi qator: ota-ona xabarida kimning ota-onasi ekani, o'zimizniki "Siz:" bilan */
function preview(t: ThreadRow): string {
  const own = t.lastDirection === "OUT" && t.lastKind === "text" ? "Siz: " : "";
  const who = t.role === "PARENT" ? `${t.students.map((s) => s.name).join(", ")} ota-onasi: ` : "";
  return `${who}${own}${t.lastText}`;
}

function Row({ t, active }: { t: ThreadRow; active: boolean }) {
  return (
    <li className="relative before:absolute before:left-[66px] before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden">
      <Link
        to={`/messages/${t.userId}`}
        aria-current={active ? "page" : undefined}
        data-testid="thread-row"
        className={`tap flex min-h-row items-center gap-3 px-4 py-2.5 ${active ? "bg-soft" : ""}`}
      >
        <Avatar id={t.userId} name={t.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-[650] leading-snug">{t.name}</span>
          <span className={`block truncate text-sub ${t.waiting ? "text-text" : "text-hint"}`}>
            {preview(t)}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="text-cap text-hint">{listTime(t.lastAt)}</span>
          <Badges t={t} />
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

const counted = (label: string, n: number) => (n ? `${label} ${n}` : label);

/** Tanlanmagan bo'lsa: javob kutayotgan bor ekan, o'sha; aks holda hammasi (BR-X01) */
function useFilter() {
  const all = useThreads("all", "").data;
  const waiting = all?.filter((t) => t.waiting > 0).length ?? 0;
  const problems = all?.filter((t) => t.problem).length ?? 0;
  const [picked, pick] = useState<ThreadFilter>();
  // Birinchi javobda qotiriladi: oxirgisiga javob yozilganda tab o'zi almashib ketmasin
  if (!picked && all) pick(waiting ? "waiting" : "all");
  const options: { value: ThreadFilter; label: string }[] = [
    { value: "waiting", label: counted("Javob kutyapti", waiting) },
    { value: "all", label: "Hammasi" },
    { value: "problems", label: counted("Yetmagan", problems) },
  ];
  return { filter: picked ?? "all", pick, options };
}

function Head(p: { searching: boolean; onSearch: () => void; onCompose: () => void; title: boolean }) {
  const Title = p.title ? "h1" : "p";
  return (
    <header className="flex items-center gap-1 px-4 pb-1 pt-3">
      <Title className="min-w-0 flex-1 text-title">Xabarlar</Title>
      <IconButton
        label={p.searching ? "Qidiruvni yopish" : "Qidiruvni ochish"}
        icon={p.searching ? <X size={22} /> : <Search size={22} />}
        onClick={p.onSearch}
      />
      <IconButton label="Yangi xabar" icon={<SquarePen size={22} />} onClick={p.onCompose} />
    </header>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="px-4 pb-2">
      <input
        autoFocus
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Qidirish"
        placeholder="Ism, farzand yoki telefon"
        className="min-h-btn w-full rounded-ctl border border-field bg-section px-3 text-base outline-none placeholder:text-hint focus:border-link"
      />
    </div>
  );
}

/** Chap panel (T-359, T-380, R-11 panel-12): javob kutayotganlar birinchi */
export function ThreadList({ activeId }: { activeId?: string }) {
  const { filter, pick, options } = useFilter();
  const [search, setSearch] = useState<string | null>(null);
  const q = useDeferredValue((search ?? "").trim());
  const list = useThreads(filter, q);
  const [compose, setCompose] = useState(false);
  if (compose) return <NewChat onClose={() => setCompose(false)} />;
  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <Head
        title={!activeId}
        searching={search !== null}
        onSearch={() => setSearch((s) => (s === null ? "" : null))}
        onCompose={() => setCompose(true)}
      />
      {search !== null && <SearchField value={search} onChange={setSearch} />}
      <Segment
        label="Suhbatlar saralashi"
        options={options}
        value={filter}
        onChange={pick}
        className="mx-4 mb-2.5"
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {list.isPending && <SkeletonList />}
        {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
        {list.data?.length === 0 && <p className="p-6 text-center text-sm text-hint">{empty(filter, q)}</p>}
        {!!list.data?.length && (
          <ul className="bg-section" aria-label="Suhbatlar">
            {list.data.map((t) => (
              <Row key={t.userId} t={t} active={t.userId === activeId} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
