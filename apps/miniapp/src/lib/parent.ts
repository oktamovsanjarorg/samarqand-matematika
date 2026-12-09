import type { ChildProgress, ChildView } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

/** Ota-onaning farzandlari (tasdiqlangan va kutilayotgan) */
export const useChildren = () =>
  useQuery({ queryKey: ["children"], queryFn: () => api<ChildView[]>("/me/children") });

/** Farzandning haftalik va oylik o'sishi (T-350) */
export const useChildProgress = (studentId: string) =>
  useQuery({
    queryKey: ["child-progress", studentId],
    queryFn: () => api<ChildProgress>(`/me/children/${studentId}/progress`),
  });
