import { Search } from "lucide-react";

/** T-301: ro'yxat ustidagi qidiruv maydoni (o'quvchilar sahifasidagi bilan bir xil ko'rinish) */
export function SearchBox(p: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="flex min-h-11 items-center gap-2 rounded-xl border border-hint/25 bg-section px-3">
      <Search size={16} className="shrink-0 text-hint" aria-hidden="true" />
      <input
        type="search"
        autoFocus={p.autoFocus}
        value={p.value}
        onChange={(e) => p.onChange(e.target.value)}
        placeholder={p.placeholder}
        aria-label={p.label ?? "Qidirish"}
        className="w-full bg-transparent text-sm outline-none"
      />
    </label>
  );
}
