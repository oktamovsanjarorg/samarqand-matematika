import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../../lib/api";
import { useOfflineTests } from "../../../lib/offline";

export interface Previous {
  title: string;
  /** Umumiy o'rtacha ball farqi (shu test minus oldingi) */
  avgDiff: number | null;
  /** O'quvchi bo'yicha ball farqi */
  diff: Map<string, number>;
}

/**
 * Shu guruhning oldingi testi (ball shkalasi va hisob turi bir xil bo'lsa): farq faqat shunda ma'noli.
 * Ro'yxat tayyor bo'lgan, oldingi test bo'lmasa `undefined`
 */
export function usePrevious(t: AdminOfflineTestDetail): Previous | undefined {
  const list = useOfflineTests();
  const prev = (list.data ?? [])
    .filter(
      (x) =>
        x.id !== t.id &&
        x.date < t.date &&
        !!t.groupName &&
        x.groupName === t.groupName &&
        x.scaleMax === t.scaleMax &&
        x.scoring === t.scoring &&
        !!x.publishedAt,
    )
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const detail = useQuery({
    queryKey: ["offline", prev?.id],
    queryFn: () => api.get<AdminOfflineTestDetail>(`/admin/offline-tests/${prev?.id}`),
    enabled: !!prev,
  });
  if (!prev || !detail.data) return undefined;
  const before = new Map(detail.data.rows.flatMap((r) => (r.userId ? [[r.userId, r.score] as const] : [])));
  const diff = new Map(
    t.rows.flatMap((r) => {
      const was = r.userId ? before.get(r.userId) : undefined;
      return r.userId && was !== undefined ? [[r.userId, r.score - was] as const] : [];
    }),
  );
  const avgDiff = t.avgScore !== null && prev.avgScore !== null ? t.avgScore - prev.avgScore : null;
  return { title: prev.title, avgDiff, diff };
}

/** "+3", "−1" (o'zgarmasa bo'sh) */
export function signed(n: number): string {
  const r = Math.round(n * 10) / 10;
  if (!r) return "";
  return `${r > 0 ? "+" : "−"}${String(Math.abs(r)).replace(".", ",")}`;
}
