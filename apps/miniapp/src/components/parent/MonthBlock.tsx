import type { ChildProgress } from "@samarqand/shared";
import { Block, Panjara, PanjaraLegend, Sheet, type PanjaraCell } from "@samarqand/ui";
import { useCallback, useState } from "react";
import { AllTime } from "./AllTime";
import { hasData, monthName, todayKey } from "./growth";
import { monthLessons } from "./lessons";

const CELL = { PRESENT: "full", LATE: "half", ABSENT: "miss" } as const satisfies Record<string, PanjaraCell>;

function Summary({ m }: { m: ReturnType<typeof monthLessons> }) {
  return (
    <p className="mt-2">
      {m.rows.length} darsdan {m.came} tasiga keldi{m.late > 0 && `, ${m.late} marta kechikdi`}.
      {m.homeworkMarked > 0 && (
        <>
          {" "}
          Uy vazifasini <b>{m.homeworkDone} marta</b> toʻliq qildi.
        </>
      )}
    </p>
  );
}

/** Shu oy bir qarashda (BR-PA02); boshqa oylar bitta havolada (T-355) */
export function MonthBlock({ d }: { d: ChildProgress }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const today = todayKey();
  const m = monthLessons(d.days, today);
  const more = hasData(d.total) && (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="tap -my-2 min-h-11 px-1 font-semibold text-link"
    >
      Oylar
    </button>
  );
  return (
    <Block title={monthName(today)} action={more} testId="child-month">
      {m.rows.length ? (
        <>
          <Panjara
            cells={m.rows.map((r) => CELL[r.status])}
            label={`${m.rows.length} darsdan ${m.came} tasiga keldi`}
          />
          <Summary m={m} />
          {m.came < m.rows.length || m.late > 0 ? (
            <div className="mt-2">
              <PanjaraLegend kind="attendance" />
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-hint">Bu oyda dars belgilanmagan. Ustoz davomat qilgach shu yerda chiqadi.</p>
      )}
      <Sheet open={open} onClose={close} title="Butun davr">
        <AllTime d={d} />
      </Sheet>
    </Block>
  );
}
