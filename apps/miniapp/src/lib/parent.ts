import type { ChildProgress, ChildView } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../store/auth";
import { api, ApiError } from "./api";

/** Ota-onaning farzandlari (tasdiqlangan va kutilayotgan) */
export const useChildren = () =>
  useQuery({ queryKey: ["children"], queryFn: () => api<ChildView[]>("/me/children") });

/** Farzandning haftalik va oylik o'sishi (T-350) */
export const useChildProgress = (studentId: string) =>
  useQuery({
    queryKey: ["child-progress", studentId],
    queryFn: () => api<ChildProgress>(`/me/children/${studentId}/progress`),
  });

/**
 * T-372: ilova ochiq turganda ustoz ota-onani ajratdi: server rolni qaytargan, har qanday so'rov 403. Qayta kirilsa
 * bo'sh kabinet o'rniga yangi odam ko'radigan birinchi sahifa chiqadi. Ko'rinishdagi xodimga tegilmaydi
 */
export function isDetached(error: unknown): boolean {
  const user = useAuth.getState().user;
  return error instanceof ApiError && error.status === 403 && user?.role === "PARENT" && !user.staffView;
}
