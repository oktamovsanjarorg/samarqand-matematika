import { ArrowDownUp, ArrowDownWideNarrow, ArrowUpNarrowWide } from "lucide-react";
import type { ReactNode } from "react";
import type { SortState } from "../lib/sort";

/**
 * T-320: ro'yxat ustidagi saralash: variant tanlovi (telefonda tizim ro'yxati ochiladi) va yo'nalish
 * tugmasi. Serverdagi tartib tanlansa yo'nalish tugmasi chiqmaydi
 */
export function SortMenu<T>({ sort }: { sort: SortState<T> }) {
  const asc = sort.dir === "asc";
  const DirIcon = asc ? ArrowUpNarrowWide : ArrowDownWideNarrow;
  return (
    <div className="flex shrink-0 items-center gap-1" data-testid="sort">
      <label className="flex min-h-11 items-center gap-2 rounded-xl border border-hint/25 bg-section pl-3 text-sm">
        <ArrowDownUp size={16} className="shrink-0 text-hint" aria-hidden="true" />
        <select
          value={sort.option.id}
          onChange={(e) => sort.choose(e.target.value)}
          aria-label="Saralash"
          className="min-h-11 max-w-[11rem] bg-transparent pr-2 text-sm font-semibold outline-none"
        >
          {sort.options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {!sort.option.keep && (
        <button
          type="button"
          onClick={sort.flip}
          aria-label={
            asc ? "Oʻsish tartibida. Teskarisiga oʻgirish" : "Kamayish tartibida. Teskarisiga oʻgirish"
          }
          title="Teskari tartib"
          data-dir={sort.dir}
          className="tap flex h-11 w-11 items-center justify-center rounded-xl border border-hint/25 bg-section text-brand"
        >
          <DirIcon size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Qidiruv maydoni (yoki boshqa narsa) va yonida saralash; tor ekranda saralash keyingi qatorga tushadi */
export function ListBar<T>({ sort, children }: { sort: SortState<T>; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children && <div className="min-w-[12rem] flex-1">{children}</div>}
      <SortMenu sort={sort} />
    </div>
  );
}
