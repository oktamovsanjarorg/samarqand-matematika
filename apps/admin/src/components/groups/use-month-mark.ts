import type { AttendanceMonth, AttendanceStatus } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { api } from "../../lib/api";
import { applyMonthMark } from "../../lib/attendance-month";

type Mark = AttendanceStatus | null;
interface Entry {
  want: Mark;
  confirmed: Mark;
}

/** Bosish tartibi: bo'sh → keldi → kelmadi → kechikdi → keldi … */
export function nextStatus(s: Mark | undefined): AttendanceStatus {
  if (s === "PRESENT") return "ABSENT";
  if (s === "ABSENT") return "LATE";
  return "PRESENT";
}

/**
 * Oylik jadvaldan belgini saqlash: jadval darhol yangilanadi (optimistic). Bir katak uchun so'rovlar
 * ketma-ket yuboriladi va tez bosilganda oxirgi holat saqlanadi. Xato bo'lsa katak server tasdiqlagan
 * holatga qaytadi va kichik xabar chiqadi. Faqat holat yuboriladi: uy vazifasi va izoh o'zgarmaydi.
 */
export function useMonthMark(groupId: string, month: string) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(new Map<string, Entry>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const mark = useCallback(
    (userId: string, date: string, status: Mark, current: Mark) => {
      const key = ["attendance-month", groupId, month];
      const base = `/admin/groups/${groupId}/attendance`;
      const paint = (s: Mark) => {
        const before = qc.getQueryData<AttendanceMonth>(key);
        if (before) qc.setQueryData(key, applyMonthMark(before, userId, date, s));
      };
      const send = (s: Mark) =>
        s
          ? api.put(base, { date, marks: [{ userId, status: s }] })
          : api.del(`${base}/${userId}?date=${date}`);
      const id = `${userId}|${date}`;
      void qc.cancelQueries({ queryKey: key });
      paint(status);
      const hit = pending.current.get(id);
      if (hit) {
        hit.want = status;
        return;
      }
      const entry: Entry = { want: status, confirmed: current };
      pending.current.set(id, entry);
      void (async () => {
        while (entry.want !== entry.confirmed) {
          const sent = entry.want;
          try {
            await send(sent);
            entry.confirmed = sent;
          } catch (e) {
            entry.want = entry.confirmed;
            paint(entry.confirmed);
            setError(e instanceof Error ? e.message : "Saqlanmadi");
            clearTimeout(timer.current);
            timer.current = setTimeout(() => setError(null), 5000);
          }
        }
        pending.current.delete(id);
        void qc.invalidateQueries({ queryKey: key });
        void qc.invalidateQueries({ queryKey: ["attendance", groupId, date] });
        void qc.invalidateQueries({ queryKey: ["groups"] });
        void qc.invalidateQueries({ queryKey: ["dashboard"] });
        void qc.invalidateQueries({ queryKey: ["stats"] });
      })();
    },
    [qc, groupId, month],
  );
  return { mark, error };
}
