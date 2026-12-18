import type { AttendanceMonth, AttendanceStatus } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { api } from "../../lib/api";
import {
  applyDraft,
  cellKey,
  draftToChanges,
  setDraftMark,
  type MonthDraft,
} from "../../lib/attendance-month";

type Mark = AttendanceStatus | null;

/** Bosish tartibi: bo'sh → keldi → kelmadi → kechikdi → keldi … */
export function nextStatus(s: Mark | undefined): AttendanceStatus {
  if (s === "PRESENT") return "ABSENT";
  if (s === "ABSENT") return "LATE";
  return "PRESENT";
}

/**
 * Oylik jadval qoralamasi: katak bosilganda holat faqat shu yerda (brauzerda) o'zgaradi, serverga hech
 * narsa ketmaydi. "Saqlash" hamma o'zgarishni bitta so'rov bilan yozadi (ota-onaga xabar ham shunda ketadi,
 * qoidasi oldingidek). Xato bo'lsa qoralama qoladi. Qoralama oyga bog'liq: oy almashsa boshidan boshlanadi.
 */
export function useMonthDraft(groupId: string, month: string, server: AttendanceMonth | undefined) {
  const qc = useQueryClient();
  const [store, setStore] = useState<{ month: string; draft: MonthDraft }>({ month, draft: {} });
  const draft = useMemo(() => (store.month === month ? store.draft : {}), [store, month]);
  const [saved, setSaved] = useState(0);
  const shown = useMemo(() => (server ? applyDraft(server, draft) : undefined), [server, draft]);

  const mutation = useMutation({
    mutationFn: (d: MonthDraft) =>
      api.put(`/admin/groups/${groupId}/attendance/batch`, { changes: draftToChanges(d) }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["attendance-month", groupId, month] });
      setStore({ month, draft: {} });
      setSaved((n) => n + 1);
      for (const key of [["attendance", groupId], ["groups"], ["dashboard"], ["stats"]])
        void qc.invalidateQueries({ queryKey: key });
    },
  });

  const mark = useCallback(
    (userId: string, date: string, status: Mark) => {
      if (!server) return;
      mutation.reset();
      setStore((s) => ({
        month,
        draft: setDraftMark(server, s.month === month ? s.draft : {}, { userId, date, status }),
      }));
    },
    [server, month, mutation],
  );
  const discard = useCallback(() => {
    mutation.reset();
    setStore({ month, draft: {} });
  }, [month, mutation]);

  return {
    shown,
    count: Object.keys(draft).length,
    changed: (userId: string, date: string) => cellKey(userId, date) in draft,
    mark,
    discard,
    /** Saqlash: muvaffaqiyatda `true`, xatoda `false` (qoralama qoladi) */
    save: () =>
      mutation.mutateAsync(draft).then(
        () => true,
        () => false,
      ),
    busy: mutation.isPending,
    error: mutation.error?.message ?? null,
    /** Har muvaffaqiyatli saqlashda oshadi: "Saqlandi" xabari uchun */
    savedTick: saved,
  };
}
