import { MAX_DRAFT_PHOTOS } from "@samarqand/shared";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "./api";
import { compressImage, imageInit } from "./image";

export const draftPhotoPath = (id: string) => `/quick-draft-photos/${id}`;

/** Qoralama rasmlari (T-404): serverda tasdiqlangach ro'yxat yangilanadi; bir necha rasm ketma-ket yuboriladi */
export function useDraftPhotos(attemptId: string, initial: string[]) {
  const [ids, setIds] = useState<string[]>(initial);
  const add = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files.slice(0, MAX_DRAFT_PHOTOS - ids.length)) {
        const body = await compressImage(file);
        const r = await api<{ id: string }>(
          `/quick-attempts/${attemptId}/draft-photos`,
          imageInit("POST", body),
        );
        setIds((cur) => [...cur, r.id]);
      }
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api<null>(`/quick-attempts/${attemptId}/draft-photos/${id}`, { method: "DELETE" });
      setIds((cur) => cur.filter((x) => x !== id));
    },
  });
  return { ids, add, remove, full: ids.length >= MAX_DRAFT_PHOTOS };
}

export type DraftPhotos = ReturnType<typeof useDraftPhotos>;
