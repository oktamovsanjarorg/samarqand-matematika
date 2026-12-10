import { attendanceNotifies, ERROR_CODES, type AttendanceSheet } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "../../lib/api";
import { draftChanges, initialDraft, type Draft, type MarkDraft } from "../../lib/attendance-draft";
import { useLocalDraft } from "../../lib/draft";
import { tashkentToday } from "../../lib/groups";
import { Button } from "../ui";
import { AttendanceRow } from "./AttendanceRow";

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

/** Telefonda holat tugmalar ustida alohida qator: uch tugma bir qatorga sig'adi */
const STATUS = "order-first w-full text-xs lg:order-none lg:w-auto lg:text-sm";

function Status(p: { dirty: boolean; saved: boolean; notifies: boolean }) {
  if (p.dirty)
    return (
      <span className={`${STATUS} font-semibold text-accent`} data-testid="attendance-dirty">
        Saqlanmagan oʻzgarishlar bor
      </span>
    );
  if (!p.saved) return null;
  return (
    <span className={`${STATUS} text-success`}>
      {p.notifies ? "Saqlandi. Oʻquvchilarga va ota-onalariga xabar boradi" : "Saqlandi"}
    </span>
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
      <ol className="divide-y divide-hint/10">
        {sheet.rows.map((r) => (
          <AttendanceRow
            key={r.userId}
            name={r.name}
            tag={r.left ? "Guruhdan chiqqan" : r.later ? "Keyin qoʻshilgan" : undefined}
            mark={draft.value[r.userId]}
            onChange={(m) => setMark(r.userId, m)}
          />
        ))}
      </ol>
      {!notifies && (
        <p className="text-sm text-hint" data-testid="attendance-silent">
          Eski sana: belgilar oʻquvchi va ota-onalarga xabar qilinmaydi
        </p>
      )}
      {/* T-356: uzun ro'yxatda ham "Saqlash" ko'rinib turadi; telefonda pastki panel (3.5rem) ustida */}
      <div
        className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex flex-wrap items-center gap-1 border-t border-hint/15 bg-section/95 px-4 py-2 backdrop-blur lg:bottom-0"
        data-testid="attendance-actions"
      >
        <Button onClick={() => save.mutate()} busy={save.isPending} disabled={!dirty}>
          Saqlash
        </Button>
        <Button variant="ghost" className="!px-2 lg:!px-4" onClick={allPresent}>
          Qolganlar keldi
        </Button>
        {dirty && (
          <Button variant="ghost" className="!px-2 lg:!px-4" onClick={draft.discard}>
            Bekor qilish
          </Button>
        )}
        <Status dirty={dirty} saved={save.isSuccess} notifies={notifies} />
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
