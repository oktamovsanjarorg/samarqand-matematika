import { attendanceNotifies, CAME_STATUSES, type AttendanceSheet } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { api } from "../../lib/api";
import { tashkentToday } from "../../lib/groups";
import { Button } from "../ui";
import { AttendanceRow, type MarkDraft } from "./AttendanceRow";

type Draft = Record<string, MarkDraft>;
const initial = (sheet: AttendanceSheet): Draft =>
  Object.fromEntries(
    sheet.rows.flatMap((r) =>
      r.status ? [[r.userId, { status: r.status, homework: r.homework, note: r.note ?? "" }]] : [],
    ),
  );

/** Serverga: kelmaganda uy vazifasi yo'q, bo'sh izoh o'chiriladi */
const toMarks = (draft: Draft) =>
  Object.entries(draft).map(([userId, m]) => ({
    userId,
    status: m.status,
    homework: CAME_STATUSES.includes(m.status) ? m.homework : null,
    note: m.note.trim() || null,
  }));

function Sheet({ groupId, sheet }: { groupId: string; sheet: AttendanceSheet }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => initial(sheet));
  const save = useMutation({
    mutationFn: () =>
      api.put<AttendanceSheet>(`/admin/groups/${groupId}/attendance`, {
        date: sheet.date,
        marks: toMarks(draft),
      }),
    onSuccess: (s) => {
      qc.setQueryData(["attendance", groupId, sheet.date], s);
      void qc.invalidateQueries({ queryKey: ["attendance-month", groupId] });
      // T-217: "bugun belgilangan" belgisi (Davomat bo'limi) va bosh sahifa hisobi yangilanadi
      void qc.invalidateQueries({ queryKey: ["groups"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  const present: MarkDraft = { status: "PRESENT", homework: null, note: "" };
  const allPresent = () =>
    setDraft(Object.fromEntries(sheet.rows.map((r) => [r.userId, draft[r.userId] ?? present])));
  const marked = Object.keys(draft).length;
  // T-242 (BR-G03): bugun va kechadan eski kun xabarsiz saqlanadi
  const notifies = attendanceNotifies(sheet.date, tashkentToday());
  return (
    <>
      <ol className="divide-y divide-hint/10">
        {sheet.rows.map((r) => (
          <AttendanceRow
            key={r.userId}
            name={r.name}
            mark={draft[r.userId]}
            onChange={(m) => setDraft((d) => ({ ...d, [r.userId]: m }))}
          />
        ))}
      </ol>
      {!notifies && (
        <p className="text-sm text-hint" data-testid="attendance-silent">
          Eski sana: belgilar oʻquvchi va ota-onalarga xabar qilinmaydi
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => save.mutate()} busy={save.isPending} disabled={!marked}>
          Saqlash
        </Button>
        <Button variant="ghost" onClick={allPresent}>
          Qolganlar keldi
        </Button>
        {save.isSuccess && (
          <span className="text-sm text-success">
            {notifies ? "Saqlandi. Oʻquvchilarga va ota-onalariga xabar boradi" : "Saqlandi"}
          </span>
        )}
      </div>
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
    </>
  );
}

/**
 * Davomat (T-055): kun tanlanadi, har o'quvchiga holat; kelmagan va kechikkanning ota-onasiga xabar.
 * T-219: kelganga uy vazifasi (bajarilgan, bajarilmagan, chala) va izoh, kelmaganga izoh
 */
export function Attendance({ groupId, title = "Davomat" }: { groupId: string; title?: ReactNode }) {
  const today = tashkentToday();
  const [date, setDate] = useState(today);
  const sheet = useQuery({
    queryKey: ["attendance", groupId, date],
    queryFn: () => api.get<AttendanceSheet>(`/admin/groups/${groupId}/attendance?date=${date}`),
    enabled: !!date,
  });
  return (
    <section className="card space-y-2" data-testid="attendance">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{title}</h2>
        <input
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Sana"
          className="min-h-11 rounded-xl border border-hint/25 bg-section px-3 text-sm"
        />
      </div>
      {sheet.data?.rows.length === 0 && <p className="text-sm text-hint">Guruhda oʻquvchi yoʻq</p>}
      {sheet.data && sheet.data.rows.length > 0 && <Sheet key={date} groupId={groupId} sheet={sheet.data} />}
      {sheet.error && <p className="text-sm text-danger">{sheet.error.message}</p>}
    </section>
  );
}
