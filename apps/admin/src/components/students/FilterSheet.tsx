import type { AdminStudentRow, StudentFilter } from "@samarqand/shared";
import { Button, Chips, MultiChips, Sheet } from "@samarqand/ui";
import type { ExportFormat } from "../../lib/download";
import type { SortState } from "../../lib/sort";
import { ExportButton } from "../ExportButton";
import { SortMenu } from "../SortMenu";

/** "Tugayotgan" tabi yo'q (Sanjar, 2026-12-17): yaqinda tugaydiganlar To'lovlar bo'limida */
export type ListFilter = Exclude<StudentFilter, "new" | "expiring">;
export const FILTER_LABELS: Record<ListFilter, string> = {
  all: "Hammasi",
  paid: "Toʻlagan",
  unpaid: "Toʻlamagan",
  archived: "Arxiv",
};

export interface GroupOption {
  value: string;
  label: string;
  count?: number;
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-sub font-semibold">{title}</p>
      {children}
    </div>
  );
}

/** R-08 (panel-07): to'lov holati, guruh, saralash va yuklab olish bitta oynada (ro'yxat tepasi bo'sh qoladi) */
export function FilterSheet(p: {
  open: boolean;
  onClose: () => void;
  filter: ListFilter;
  onFilter: (f: ListFilter) => void;
  groups: GroupOption[];
  /** Tanlangan guruhlar (bo'sh = hammasi) */
  group: string[];
  onGroup: (ids: string[]) => void;
  sort: SortState<AdminStudentRow>;
  onExport?: (f: ExportFormat) => void;
}) {
  const filters = (Object.keys(FILTER_LABELS) as ListFilter[]).map((value) => ({
    value,
    label: FILTER_LABELS[value],
  }));
  return (
    <Sheet
      open={p.open}
      onClose={p.onClose}
      title="Filtr va saralash"
      testId="student-filters"
      footer={
        <Button wide onClick={p.onClose}>
          Roʻyxatni koʻrsatish
        </Button>
      }
    >
      <Part title="Holati">
        <Chips inBlock label="Toʻlov holati" options={filters} value={p.filter} onChange={p.onFilter} />
      </Part>
      <Part title="Guruhi">
        <MultiChips
          inBlock
          label="Guruhlar"
          allLabel="Hamma guruh"
          options={p.groups}
          value={p.group}
          onChange={p.onGroup}
        />
      </Part>
      <Part title="Tartibi">
        <SortMenu sort={p.sort} />
      </Part>
      {p.onExport && (
        <Part title="Roʻyxatni yuklab olish">
          <ExportButton onExport={p.onExport} />
        </Part>
      )}
    </Sheet>
  );
}
