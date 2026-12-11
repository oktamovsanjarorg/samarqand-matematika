import type { MessageView } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post } from "./api";

const KEY = ["messages"];

/** Ustoz bilan yozishma (T-360): sahifa ochiq turganda javob o'zi ko'rinadi */
export function useMessages() {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: KEY,
    queryFn: () => api<MessageView[]>("/me/messages"),
    staleTime: 0,
    refetchInterval: 10_000,
  });
  const send = useMutation({
    mutationFn: (text: string) => post<MessageView[]>("/me/messages", { text }),
    onSuccess: (v) => qc.setQueryData(KEY, v),
  });
  return { list, send };
}
