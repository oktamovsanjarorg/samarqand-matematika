import {
  attendanceNotifies,
  ERROR_CODES,
  type AttendanceSheet,
  type AttendanceStatus,
} from "@samarqand/shared";
import { Button } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "../../lib/api";
import { draftChanges, initialDraft, type Draft, type MarkDraft } from "../../lib/attendance-draft";
import { useLocalDraft } from "../../lib/draft";
import { useSearchParams } from "react-router-dom";
import { tashkentToday } from "../../lib/groups";
import { AttendanceDone } from "./AttendanceDone";
import { AttendanceRow } from "./AttendanceRow";
import { DayPicker, initialDay } from "./DayPicker";

const PRESENT: MarkDraft = { status: "PRESENT", homework: null, note: "" };

/** T-243: faqat o'zgarganlar yuboriladi; olib tashlanganlar alohida o'chiriladi */
function useSave(groupId: string, sheet: AttendanceSheet, draft: Draft) {
  const qc = useQueryClient();
  const base = `/admin/groups/${groupId}/attendance`;
  return useMutation({
    mutationFn: async () => {
      const { marks, removed } = draftChanges(sheet, draft);
      const seen = new Map(sheet.rows.map((r) => [r.userId, r.updatedAt]));
      let s = sheet;
      for (const id of removed) {
        const since = seen.get(id);
        const q = `date=${sheet.date}${since ? `&since=${encodeURIComponent(since)}` : ""}`;
        s = await api.del<AttendanceSheet>(`${base}/${id}?${q}`);
      }
      if (marks.length) s = await api.put<AttendanceSheet>(base, { date: sheet.date, marks });
      return s;
    },
    onSuccess: (s) => {
      qc.setQueryData(["attendance", groupId, sheet.date], s);
      void qc.invalidateQueries({ queryKey: ["attendance-month", groupId] });
      // T-217: "bugun belgilangan" belgisi (Davomat bo'limi) va bosh sahifa hisobi yangilanadi
      void qc.invalidateQueries({ queryKey: ["groups"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    // T-253: boshqa xodim oraliqda o'zgartirgan (409): varaq qayta yuklanadi, xabar ko'rinadi
    onError: (e) => {
      if (e instanceof ApiError && e.code === ERROR_CODES.ATTENDANCE_CHANGED)
        void qc.invalidateQueries({ queryKey: ["attendance", groupId, sheet.date] });
    },
  });
}

/** Pastki paneldagi hisob: "2 keldi, 1 kechikdi, 1 kelmadi, 2 qoldi" */
function tally(sheet: AttendanceSheet, draft: Draft): string {
  const marks = sheet.rows.map((r) => draft[r.userId]?.status);
  const n = (s: AttendanceStatus) => marks.filter((m) => m === s).length;
  const left = sheet.rows.filter((r) => !r.left && !draft[r.userId]).length;
  const parts = [`${n("PRESENT")} keldi`, `${n("LATE")} kechikdi`, `${n("ABSENT")} kelmadi`];
  return left ? `${parts.join(", ")}, ${left} qoldi` : parts.join(", ");
}

/**
 * Pastda doim ko'rinadigan panel (T-356): hisob, "Qolganlar keldi" va bitta asosiy tugma. Tugma nima bo'lishini
 * aytadi: bugun va kecha "Saqlash va xabar yuborish", eski kun (BR-G03) "Saqlash"
 */
function Footer(p: {
  summary: string;
  dirty: boolean;
  notifies: boolean;
  busy: boolean;
  onSave: () => void;
  onAll: () => void;
  onDiscard: () => void;
}) {
  return (
    <div
      className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 space-y-2 border-t border-line bg-section/95 px-4 py-2.5 backdrop-blur lg:bottom-0"
      data-testid="attendance-actions"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 text-sub">
        <span>{p.summary}</span>
        <span className="flex gap-3">
          {p.dirty && (
            <button type="button" className="tap min-h-9 font-semibold text-hint" onClick={p.onDiscard}>
              Bekor qilish
            </button>
          )}
          <button type="button" className="tap min-h-9 font-semibold text-link" onClick={p.onAll}>
            Qolganlar keldi
          </button>
        </span>
      </div>
      {p.dirty && (
        <p className="text-cap text-accent" data-testid="attendance-dirty">
          Saqlanmagan oʻzgarishlar bor
        </p>
      )}
      <Button wide onClick={p.onSave} disabled={!p.dirty || p.busy}>
        {p.notifies ? "Saqlash va xabar yuborish" : "Saqlash"}
      </Button>
    </div>
  );
}

/**
 * T-243: qoralama brauzerda turadi (boshqa guruh yoki sanaga o'tib qaytganda, sahifa yangilansa ham
 * yo'qolmaydi), "Saqlandi" faqat o'zgarish qolmaganda; tanlangan holatni qayta bosish belgini olib tashlaydi
 */
function Sheet({ groupId, sheet }: { groupId: string; sheet: AttendanceSheet }) {
  const server = useMemo(() => initialDraft(sheet), [sheet]);
  const draft = useLocalDraft<Draft>(`attendance:${groupId}:${sheet.date}`, server);
  const save = useSave(groupId, sheet, draft.value);
  const { marks, removed } = draftChanges(sheet, draft.value);
  const dirty = marks.length + removed.length > 0;
  const allPresent = () =>
    draft.set((d) => ({
      ...d,
      // T-245: chiqib ketgan va keyin qo'shilgan o'quvchi avtomatik "keldi" bo'lmaydi
      ...Object.fromEntries(
        sheet.rows.filter((r) => !r.left && !r.later).map((r) => [r.userId, d[r.userId] ?? PRESENT]),
      ),
    }));
  const setMark = (id: string, m: MarkDraft | null) =>
    draft.set(({ [id]: _old, ...rest }) => (m ? { ...rest, [id]: m } : rest));
  // T-242 (BR-G03): bugun va kechadan eski kun xabarsiz saqlanadi
  const notifies = attendanceNotifies(sheet.date, tashkentToday());
  return (
    <>
      {save.isSuccess && !dirty && <AttendanceDone sheet={sheet} notifies={notifies} />}
      {!notifies && (
        <p className="px-4 pt-2 text-sub text-hint" data-testid="attendance-silent">
          Eski sana: belgilar oʻquvchi va ota-onalarga xabar qilinmaydi
        </p>
      )}
      <ol className="pt-1">
        {sheet.rows.map((r) => (
          <AttendanceRow
            key={r.userId}
            id={r.userId}
            name={r.name}
            tag={r.left ? "Guruhdan chiqqan" : r.later ? "Keyin qoʻshilgan" : undefined}
            mark={draft.value[r.userId]}
            onChange={(m) => setMark(r.userId, m)}
          />
        ))}
      </ol>
      {save.error && (
        <p role="alert" className="px-4 pb-2 text-sub text-danger">
          {save.error.message}
        </p>
      )}
      <Footer
        summary={tally(sheet, draft.value)}
        dirty={dirty}
        notifies={notifies}
        busy={save.isPending}
        onSave={() => save.mutate()}
        onAll={allPresent}
        onDiscard={draft.discard}
      />
    </>
  );
}

/**
 * Davomat (T-055, R-07 panel-04): kun tanlanadi, har o'quvchiga holat; kelmagan va kechikkanning ota-onasiga xabar.
 * T-219: kelganga uy vazifasi va izoh, kelmaganga izoh. `side`: kun tanlagich yonida (masalan "Oylik jadval")
 */
export function Attendance(p: { groupId: string; title?: ReactNode; side?: ReactNode }) {
  const { groupId } = p;
  const [params] = useSearchParams();
  const [date, setDate] = useState(() => initialDay(params.get("sana")));
  const sheet = useQuery({
    queryKey: ["attendance", groupId, date],
    queryFn: () => api.get<AttendanceSheet>(`/admin/groups/${groupId}/attendance?date=${date}`),
    enabled: !!date,
  });
  return (
    <section className="bg-section md:rounded-block" data-testid="attendance">
      <div className="space-y-1 px-3 pt-2">
        {p.title && <h2 className="px-1 pt-1 text-block">{p.title}</h2>}
        <DayPicker date={date} onChange={setDate} side={p.side} />
      </div>
      {sheet.isPending && <div className="mx-4 my-3 h-40 rounded-lg bg-track" aria-hidden="true" />}
      {sheet.data?.rows.length === 0 && (
        <p className="px-4 py-3.5 text-sub text-hint">Guruhda oʻquvchi yoʻq</p>
      )}
      {sheet.data && sheet.data.rows.length > 0 && <Sheet key={date} groupId={groupId} sheet={sheet.data} />}
      {sheet.error && <p className="px-4 py-3 text-sub text-danger">{sheet.error.message}</p>}
    </section>
  );
}
