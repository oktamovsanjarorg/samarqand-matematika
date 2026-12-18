import type { AdminQuickTestDetail, QuickPublishResult } from "@samarqand/shared";
import { Button } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { Foot } from "../offline/paper/Foot";

/** Nashrga nima yetishmayapti (bo'sh: tayyor) */
function missingText(t: AdminQuickTestDetail) {
  const lost = t.key.filter((k) => !k).length;
  if (lost) return `Nashrga ${lost} ta javob yetishmayapti`;
  if (!t.pageCount && !t.bank.length) return "Nashr uchun fayl yuklang";
  return "";
}

/** Nashr: kalit va fayl tayyor bo'lsa; nashrda o'quvchilarga bir marta Telegram xabari (BR-QT05, BR-QT06) */
export function PublishFoot({ t }: { t: AdminQuickTestDetail }) {
  const qc = useQueryClient();
  const publish = useMutation({
    mutationFn: () => api.post<QuickPublishResult>(`/admin/quick-tests/${t.id}/publish`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quick", t.id] }),
  });
  if (t.publishedAt)
    return publish.data ? (
      <p className="px-4 text-sub text-success md:px-0" role="status">
        Nashr qilingan · {publish.data.sent} ta oʻquvchiga xabar ketdi
      </p>
    ) : null;
  const missing = missingText(t);
  return (
    <Foot>
      {missing && <p className="text-sub">{missing}</p>}
      <Button wide onClick={() => publish.mutate()} disabled={!!missing || publish.isPending}>
        Nashr qilish va oʻquvchilarga yuborish
      </Button>
      {publish.error && <p className="text-sub text-danger">{publish.error.message}</p>}
    </Foot>
  );
}
