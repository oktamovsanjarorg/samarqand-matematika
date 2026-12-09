import type { QuickAttemptView, QuickResultView, StudentQuickRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api, post } from "./api";

/** Tez test (T-338): ro'yxat, urinish va natija so'rovlari */
export const QUICK_LIST = ["quick-tests"];
export const useQuickList = () =>
  useQuery({ queryKey: QUICK_LIST, queryFn: () => api<StudentQuickRow[]>("/quick-tests") });

export const startQuick = (id: string) => post<QuickAttemptView>(`/quick-tests/${id}/start`);
export const getAttempt = (id: string) => api<QuickAttemptView>(`/quick-attempts/${id}`);
export const getResult = (id: string) => api<QuickResultView>(`/quick-attempts/${id}/result`);

export { LETTERS, nextBlank, questionsOf } from "./quick-sheet";
