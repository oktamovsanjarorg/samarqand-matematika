import { Search } from "lucide-react";
import { useState, type ReactNode } from "react";

export interface RailItem {
  id: string;
  /** Tugmadagi asosiy matn (guruh nomi); qidiruv shu bo'yicha */
  name: string;
  /** Nom oldidagi belgi (masalan, "bugun belgilangan" ✓) */
  icon?: ReactNode;
  /** O'ng tomondagi son (o'quvchilar yoki belgilanganlar) */
  count?: ReactNode;
  /** Faqat ekran o'quvchi uchun qo'shimcha (", bugun belgilangan") */
  sr?: string;
}

/** Qidiruv shu sondan ko'p guruhda chiqadi (faqat kompyuterda) */
const SEARCH_FROM = 8;

const BTN =
  "tap flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-4 text-sm font-semibold " +
  "lg:min-h-10 lg:w-full lg:shrink lg:justify-between lg:gap-2 lg:whitespace-normal lg:rounded-xl lg:px-3 lg:text-left";
const ON = "bg-brand text-white";
const OFF = "bg-section text-hint lg:bg-transparent lg:text-text lg:hover:bg-hint/10";

function RailButton({ item, on, onClick }: { item: RailItem; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`${BTN} ${on ? ON : OFF}`}>
      <span className="flex min-w-0 items-center gap-1">
        {item.icon}
        <span className="lg:line-clamp-2">{item.name}</span>
      </span>
      {item.count !== undefined && (
        <span className={`shrink-0 font-normal tabular-nums ${on ? "" : "lg:text-hint"}`}>{item.count}</span>
      )}
      {item.sr && <span className="sr-only">{item.sr}</span>}
    </button>
  );
}

function RailSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="mb-1 hidden items-center gap-2 rounded-xl border border-hint/25 bg-surface px-3 lg:flex">
      <Search size={16} className="shrink-0 text-hint" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Guruh qidirish"
        aria-label="Guruh qidirish"
        className="min-h-10 w-full min-w-0 bg-transparent text-sm outline-none"
      />
    </label>
  );
}

/**
 * Guruh tanlovi hamma sahifada bir xil: telefonda yuqorida suriladigan chiplar (chiziqsiz), kompyuterda chap
 * tomonda doim ko'rinib turadigan ro'yxat, kontent esa o'ngda. Ko'p guruhda qidiruv chiqadi. Tanlangan guruh
 * qidiruvga mos kelmasa ham ro'yxatda qoladi
 */
export function GroupRail(p: {
  items: RailItem[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? p.items.filter((i) => i.id === p.value || i.name.toLowerCase().includes(needle))
    : p.items;
  return (
    <div className="space-y-3 lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:items-start lg:gap-4 lg:space-y-0">
      <aside className="space-y-1 lg:sticky lg:top-4 lg:rounded-card lg:border lg:border-hint/15 lg:bg-section lg:p-2">
        <p className="hidden px-2 pb-1 pt-1 text-xs font-bold uppercase tracking-wide text-hint lg:block">
          {p.label}
        </p>
        {p.items.length > SEARCH_FROM && <RailSearch value={q} onChange={setQ} />}
        {/* relative: sr-only matn aylantiriladigan qatordan chiqib, sahifani kengaytirmasin */}
        <div
          className="no-scrollbar relative -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:mx-0 lg:max-h-[calc(100vh-12rem)] lg:flex-col lg:gap-0.5 lg:overflow-y-auto lg:overflow-x-hidden lg:px-0"
          role="group"
          aria-label={p.label}
        >
          {shown.map((i) => (
            <RailButton key={i.id} item={i} on={i.id === p.value} onClick={() => p.onChange(i.id)} />
          ))}
        </div>
        {p.footer}
      </aside>
      <div className="min-w-0 space-y-4">{p.children}</div>
    </div>
  );
}
