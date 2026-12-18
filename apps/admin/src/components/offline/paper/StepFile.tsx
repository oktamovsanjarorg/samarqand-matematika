import { Block, Button, Field } from "@samarqand/ui";
import { tashkentToday, useGroups } from "../../../lib/groups";
import { TablePicker } from "../../TablePicker";
import { Foot } from "./Foot";
import type { Head, Paper } from "./usePaper";

/** T-284 (ustoz so'rovi 1): bir nechta guruh tanlanadi; birinchisi asosiy. Hech biri: guruhsiz */
function GroupPicks({ v, set }: { v: Head; set: (h: Head) => void }) {
  const active = (useGroups().data ?? []).filter((g) => g.isActive);
  if (!active.length) return null;
  const toggle = (id: string) =>
    set({
      ...v,
      groupIds: v.groupIds.includes(id) ? v.groupIds.filter((x) => x !== id) : [...v.groupIds, id],
    });
  return (
    <div>
      <p className="mb-1 text-sub font-semibold">Guruhlar</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Guruhlar">
        {active.map((g) => {
          const on = v.groupIds.includes(g.id);
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(g.id)}
              className={`tap min-h-[38px] rounded-full px-[13px] text-sub font-semibold ${on ? "bg-brand text-white" : "bg-soft"}`}
            >
              {g.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function StepFile({ p }: { p: Paper }) {
  const { head, setHead, preview } = p;
  const ready = !!preview.data?.rows.length && head.title.trim().length >= 2;
  return (
    <>
      <Block>
        <TablePicker onText={p.pickFile} />
        <p className="mt-2.5 text-sub text-hint">
          Skaner eksporti yoki Excel/CSV: Ism va Q1, Q2 … ustunlari boʻlsa yetarli (ixtiyoriy Telefon). 1 —
          toʻgʻri, 0 — xato.
        </p>
        {preview.error && (
          <p className="mt-2 text-sub text-danger" role="alert">
            {preview.error.message}
          </p>
        )}
      </Block>
      <Block>
        <div className="space-y-3">
          <Field
            label="Test nomi"
            value={head.title}
            onChange={(e) => setHead({ ...head, title: e.target.value })}
          />
          <Field
            label="Sana"
            type="date"
            value={head.date}
            max={tashkentToday()}
            onChange={(e) => setHead({ ...head, date: e.target.value })}
          />
          <GroupPicks v={head} set={setHead} />
        </div>
      </Block>
      <Foot>
        <Button wide onClick={p.toNames} disabled={!ready || preview.isPending}>
          Davom etish
        </Button>
      </Foot>
    </>
  );
}
