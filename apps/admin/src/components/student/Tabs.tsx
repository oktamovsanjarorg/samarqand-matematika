import type { AdminStudentCard } from "@samarqand/shared";
import { useEffect, useRef } from "react";
import type { StudentTab } from "./Overview";

export type TabDef = { id: StudentTab; label: string; alert?: boolean };

/** Bo'limlar (T-299); qizil nuqta: shu bo'limda qiladigan ish bor */
export function tabsOf(c: AdminStudentCard): TabDef[] {
  const s = c.student;
  const unpaid = !!s.acceptedAt && s.accessMode === "AUTO" && !c.paidUntil;
  return [
    { id: "overview", label: "Umumiy" },
    { id: "results", label: "Natijalar" },
    { id: "attendance", label: "Davomat", alert: s.attendance30.absent >= 3 },
    { id: "billing", label: "Toʻlov", alert: unpaid },
    { id: "parents", label: "Ota-ona", alert: c.school.parents.pending > 0 },
    { id: "settings", label: "Sozlamalar" },
  ];
}

/** Segment ko'rinishidagi tablar: tanlangani oq. Telefonda yonga suriladi, tanlangani ko'rinib turadi */
export function Tabs(p: { tabs: TabDef[]; value: StudentTab; onChange: (t: StudentTab) => void }) {
  const nav = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (nav.current && el) nav.current.scrollLeft = Math.max(0, el.offsetLeft - 16);
  }, [p.value]);
  return (
    <div ref={nav} className="max-w-full overflow-x-auto" aria-label="Oʻquvchi boʻlimlari">
      <div className="flex w-max gap-1 rounded-xl bg-hint/10 p-1" role="tablist">
        {p.tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={p.value === t.id}
            onClick={() => p.onChange(t.id)}
            className={`relative min-h-10 whitespace-nowrap rounded-lg px-3.5 text-sm font-bold ${p.value === t.id ? "bg-section text-text shadow-sm" : "text-hint hover:text-text"}`}
          >
            {t.label}
            {t.alert && (
              <span
                className="absolute right-1 top-1 h-2 w-2 rounded-full bg-danger"
                aria-label="diqqat talab qiladi"
              />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
