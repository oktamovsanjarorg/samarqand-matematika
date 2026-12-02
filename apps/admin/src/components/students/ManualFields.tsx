import type { AdminGroupRow } from "@samarqand/shared";

export const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";

export function GroupSelect(p: { groups: AdminGroupRow[]; value: string; onChange: (id: string) => void }) {
  return (
    <label className="block space-y-1 text-sm font-semibold">
      <span>Guruh</span>
      <select value={p.value} onChange={(e) => p.onChange(e.target.value)} className={`${field} font-normal`}>
        <option value="">Guruhsiz (online)</option>
        {p.groups
          .filter((g) => g.isActive)
          .map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
      </select>
    </label>
  );
}
