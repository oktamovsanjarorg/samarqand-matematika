import type { ThreadFilter, ThreadRow, ThreadView } from "@samarqand/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

const LIST = "messages";
const threadKey = (userId: string) => ["thread", userId];

/** Suhbatlar: yangi xabar o'zi ko'rinsin (oyna faol bo'lganda 20 soniyada bir) */
export const useThreads = (filter: ThreadFilter, q: string) =>
  useQuery({
    queryKey: [LIST, filter, q],
    queryFn: () => api.get<ThreadRow[]>(`/admin/messages?filter=${filter}&q=${encodeURIComponent(q)}`),
    placeholderData: keepPreviousData,
    refetchInterval: 20_000,
  });

export const useThread = (userId: string) =>
  useQuery({
    queryKey: threadKey(userId),
    queryFn: () => api.get<ThreadView>(`/admin/messages/${userId}`),
    refetchInterval: 10_000,
  });

/** Javob yoki "Javob shart emas": suhbat, ro'yxat va menyudagi son yangilanadi */
export function useThreadActions(userId: string) {
  const qc = useQueryClient();
  const onSuccess = (t: ThreadView) => {
    qc.setQueryData(threadKey(userId), t);
    return Promise.all([
      qc.invalidateQueries({ queryKey: [LIST] }),
      qc.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  };
  const reply = useMutation({
    mutationFn: (text: string) => api.post<ThreadView>(`/admin/messages/${userId}`, { text }),
    onSuccess,
  });
  const handled = useMutation({
    mutationFn: () => api.post<ThreadView>(`/admin/messages/${userId}/handled`),
    onSuccess,
  });
  return { reply, handled };
}
