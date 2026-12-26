import { formatSum, type TransferCounts, type TransferDownload } from "@samarqand/shared";
import { Block, List, Note, Row } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { api } from "../../lib/api";
import { saveAndSend } from "../../lib/send-file";
import { Button, ErrorState, SkeletonList } from "../ui";

const KEY = ["transfer"];
const LABELS: [keyof TransferCounts, string][] = [
  ["groups", "Guruhlar"],
  ["students", "Oʻquvchilar"],
  ["parents", "Ota-onalar"],
  ["attendance", "Davomat belgilari"],
  ["payments", "Toʻlovlar"],
  ["results", "Test natijalari"],
];

/** T-408 (BR-E01): hamma ma'lumot bitta faylda; ustoz uni yangi Ustoz botiga yuboradi. Faqat ustozda */
export function TransferSection() {
  const qc = useQueryClient();
  const counts = useQuery({ queryKey: KEY, queryFn: () => api.get<TransferCounts>("/admin/transfer") });
  const load = useMutation({
    mutationFn: () => api.post<TransferDownload>("/admin/transfer"),
    onSuccess: (d) => {
      qc.setQueryData(KEY, d.counts);
      saveAndSend(new Blob([JSON.stringify(d.file)], { type: "application/json" }), d.name);
    },
  });
  return (
    <>
      <Block>
        <div className="space-y-3">
          <p>
            Guruhlar, oʻquvchilar va ularning yozuvlari bitta faylda. Faylni yangi Ustoz botiga yuboring. Bu
            ilovada hech narsa oʻzgarmaydi.
          </p>
          <Button onClick={() => load.mutate()} busy={load.isPending} className="w-full">
            {!load.isPending && <Download size={18} aria-hidden="true" />}
            Yuklab olish
          </Button>
          {load.error && (
            <p role="alert" className="text-sm text-danger">
              {load.error.message}
            </p>
          )}
          <p className="text-sub text-hint">Fayl botdagi chatingizga ham keladi.</p>
        </div>
      </Block>
      {counts.isPending && <SkeletonList rows={4} />}
      {counts.error && <ErrorState message={counts.error.message} onRetry={() => counts.refetch()} />}
      {counts.data && (
        <Block title="Faylga kiradi" flush testId="transfer-counts">
          <List label="Faylga kiradi">
            {LABELS.map(([key, label]) => (
              <Row key={key} title={label} value={formatSum(counts.data[key])} />
            ))}
          </List>
        </Block>
      )}
      <div className="px-4 md:px-0">
        <Note>
          Arxiv guruhlar va guruhdan chiqqan oʻquvchilar ham kiradi. Faylda ism va telefon raqamlari bor: uni
          faqat Ustoz botiga yuboring. Parollar va yozishmalar faylga kirmaydi.
        </Note>
      </div>
    </>
  );
}
