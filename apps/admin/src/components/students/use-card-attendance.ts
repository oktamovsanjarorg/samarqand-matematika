import type { AttendanceStatus, MyAttendance } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { api } from "../../lib/api";
import { nextStatus } from "../groups/use-month-draft";

/** Saqlanmagan o'zgarishlar: sana → yangi holat */
export type CardDraft = Record<string, AttendanceStatus>;
type Change = { userId: string; date: string; status: AttendanceStatus };

/** Serverdagi holatdan farq qiladigan o'zgarishlargina (aylanib o'z holiga qaytgan chip hisoblanmaydi) */
export function liveDraft(server: MyAttendance[], draft: CardDraft): CardDraft {
  const saved = new Map(server.map((a) => [a.date, a.status]));
  return Object.fromEntries(Object.entries(draft).filter(([d, s]) => saved.has(d) && saved.get(d) !== s));
}

/** Saqlash so'rovlari: belgi qaysi guruhda qo'yilgan bo'lsa o'sha guruhga (odatda bitta guruh) */
export function changesByGroup(
  userId: string,
  server: MyAttendance[],
  draft: CardDraft,
): Map<string, Change[]> {
  const out = new Map<string, Change[]>();
  for (const a of server) {
    const status = draft[a.date];
    if (!status || !a.groupId) continue;
    out.set(a.groupId, [...(out.get(a.groupId) ?? []), { userId, date: a.date, status }]);
  }
  return out;
}

/**
 * O'quvchi kartasidagi davomat qoralamasi: chip bosilganda holat faqat brauzerda aylanadi (oylik jadval
 * bilan bir xil tartib), "Saqlash" oylik jadvalning ommaviy endpoint'iga yozadi. Xato bo'lsa qoralama qoladi.
 */
export function useCardAttendance(userId: string, server: MyAttendance[]) {
  const qc = useQueryClient();
  const [raw, setRaw] = useState<CardDraft>({});
  const [saved, setSaved] = useState(0);
  const draft = useMemo(() => liveDraft(server, raw), [server, raw]);
  const shown = useMemo(
    () => server.map((a) => (draft[a.date] ? { ...a, status: draft[a.date] ?? a.status } : a)),
    [server, draft],
  );

  const mutation = useMutation({
    mutationFn: (d: CardDraft) =>
      Promise.all(
        [...changesByGroup(userId, server, d)].map(([groupId, changes]) =>
          api.put(`/admin/groups/${groupId}/attendance/batch`, { changes }),
        ),
      ),
    onSuccess: () => setSaved((n) => n + 1),
    // Xatoda ham: bir guruh yozilib, boshqasi yozilmagan bo'lsa ekrandagi holat serverga mos bo'lsin
    onSettled: async () => {
      await qc.invalidateQueries({ queryKey: ["student", userId] });
      for (const key of [["attendance-month"], ["attendance"], ["groups"], ["dashboard"], ["stats"]])
        void qc.invalidateQueries({ queryKey: key });
    },
  });

  return {
    shown,
    count: Object.keys(draft).length,
    changed: (date: string) => date in draft,
    press: (row: { date: string; status: AttendanceStatus }) => {
      mutation.reset();
      setRaw({ ...draft, [row.date]: nextStatus(row.status) });
    },
    discard: () => {
      mutation.reset();
      setRaw({});
    },
    /** Saqlash: muvaffaqiyatda `true`, xatoda `false` (qoralama qoladi) */
    save: () =>
      mutation.mutateAsync(draft).then(
        () => true,
        () => false,
      ),
    busy: mutation.isPending,
    error: mutation.error?.message ?? null,
    savedTick: saved,
  };
}
