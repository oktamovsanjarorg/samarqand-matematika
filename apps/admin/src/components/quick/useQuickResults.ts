import type { AdminQuickResults } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";

/** Natijalar va Statistika bitta so'rovdan (T-340) */
export const useQuickResults = (id: string) =>
  useQuery({
    queryKey: ["quick-results", id],
    queryFn: () => api.get<AdminQuickResults>(`/admin/quick-tests/${id}/results`),
  });
