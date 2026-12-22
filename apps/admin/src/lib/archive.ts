import {
  ARCHIVE_REASON_LABELS,
  type ArchiveReason,
  type ArchiveResult,
  type RestoreResult,
  type StudentArchive,
} from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { formatDate } from "./labels";
import { notify } from "./notice";

/** "Arxivda: kelmay qoʻygan, 22.12.2026" */
export const archiveText = (a: StudentArchive) =>
  `Arxivda: ${ARCHIVE_REASON_LABELS[a.reason].toLowerCase()}, ${formatDate(a.at).slice(0, 10)}`;

/** Arxiv hamma sanoqqa ta'sir qiladi (qarz, tushum, guruh, bosh sahifa): keshdagi hammasi yangilanadi */
function useRefresh() {
  const qc = useQueryClient();
  // Kutilmaydi: ro'yxat yangilanib oyna yopilsa ham chaqiruvchining onSuccess'i ishlasin
  return () => void qc.invalidateQueries();
}

const failed = (e: Error) => notify({ tone: "danger", text: e.message });

/** Arxivdan tiklash; guruhi yopilgan bo'lsa ustozga aytiladi */
export function useRestore() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (userIds: string[]) => api.post<RestoreResult>("/admin/students/restore", { userIds }),
    onSuccess: (r) => {
      notify({
        tone: "success",
        text: r.ungrouped
          ? `Tiklandi. ${r.ungrouped} oʻquvchining guruhi yopilgan: guruhga qoʻshing`
          : "Tiklandi: oʻquvchi guruhiga qaytdi",
      });
      refresh();
    },
    onError: failed,
  });
}

/** Arxivlash: tugagach "Qaytarish" tugmali xabar chiqadi */
export function useArchive() {
  const refresh = useRefresh();
  const restore = useRestore();
  return useMutation({
    mutationFn: (p: { userIds: string[]; reason: ArchiveReason }) =>
      api.post<ArchiveResult>("/admin/students/archive", p),
    onSuccess: ({ userIds }) => {
      if (userIds.length)
        notify({
          tone: "success",
          text: `${userIds.length} oʻquvchi arxivlandi`,
          action: { label: "Qaytarish", run: () => restore.mutate(userIds) },
        });
      refresh();
    },
  });
}

/** "Hali oʻqiyapti": koʻrib chiqish roʻyxatidan vaqtincha chiqadi, qarzdorlarda qoladi */
export function useStudying() {
  const refresh = useRefresh();
  const send = (userIds: string[], studying: boolean) =>
    api.post<ArchiveResult>("/admin/payments/review/studying", { userIds, studying });
  const undo = useMutation({
    mutationFn: (userIds: string[]) => send(userIds, false),
    onSuccess: () => refresh(),
    onError: failed,
  });
  return useMutation({
    mutationFn: (userIds: string[]) => send(userIds, true),
    onSuccess: ({ userIds }) => {
      if (userIds.length)
        notify({
          tone: "success",
          text: `${userIds.length} oʻquvchi: hali oʻqiyapti`,
          action: { label: "Qaytarish", run: () => undo.mutate(userIds) },
        });
      refresh();
    },
    onError: failed,
  });
}
