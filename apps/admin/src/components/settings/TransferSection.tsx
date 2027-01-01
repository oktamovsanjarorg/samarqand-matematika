import { formatSum, type TransferCounts, type TransferDownload } from "@samarqand/shared";
import { Block, List, Note, Row } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { api } from "../../lib/api";
import { saveAndSend } from "../../lib/send-file";
import { XLSX_MIME } from "../../lib/xlsx-mime";
import { Button, ErrorState, SkeletonList } from "../ui";
import { TransferPhotosBlock } from "./TransferPhotosBlock";

const KEY = ["transfer"];
const part = (word: string, n: number) => (n > 0 ? [`${word} ${formatSum(n)}`] : []);
const among = (...parts: string[][]) => (parts.flat().length ? `shundan ${parts.flat().join(", ")}` : false);
/** Ustoz fayldan tugatgan va o'chirilganlarni ham qidiradi: ular alohida aytiladi */
const LABELS: [keyof TransferCounts, string, ((c: TransferCounts) => string | false)?][] = [
  [
    "groups",
    "Guruhlar",
    (c) => among(part("arxivda", c.archivedGroups), part("oʻchirilgan", c.deletedGroups)),
  ],
  [
    "students",
    "Oʻquvchilar",
    (c) => among(part("tugatgan", c.finished), part("oʻchirilgan", c.deletedStudents)),
  ],
  ["parents", "Ota-onalar"],
  ["attendance", "Davomat belgilari"],
  ["payments", "Toʻlovlar", (c) => among(part("rad etilgan yoki oʻchirilgan", c.voidPayments))],
  ["results", "Test natijalari"],
  ["messages", "Yozishmalar"],
  ["aiMessages", "AI suhbat xabarlari"],
  ["broadcasts", "Eʼlonlar"],
  ["subscriptions", "Obunalar"],
];

/** Excel yozuvchi kod faqat tugma bosilganda yuklanadi */
async function downloadBook(): Promise<TransferCounts> {
  const [{ name, counts, file }, { writeBook }, { transferSheets }] = await Promise.all([
    api.post<TransferDownload>("/admin/transfer"),
    import("../../lib/xlsx-book"),
    import("../../lib/transfer-book"),
  ]);
  const data = writeBook(transferSheets(file));
  saveAndSend(new Blob([data as BlobPart], { type: XLSX_MIME }), `${name}.xlsx`);
  return counts;
}

/** T-408 (BR-E01): hamma ma'lumot bitta faylda. Faqat ustozda. Matnda fayl qayerga borishi aytilmaydi (Sanjar, 2026-12-26) */
export function TransferSection() {
  const qc = useQueryClient();
  const counts = useQuery({ queryKey: KEY, queryFn: () => api.get<TransferCounts>("/admin/transfer") });
  const load = useMutation({
    mutationFn: downloadBook,
    onSuccess: (c) => qc.setQueryData(KEY, c),
  });
  return (
    <>
      <Block>
        <div className="space-y-3">
          <p>Hamma maʼlumotingiz bitta faylda. Ilovada hech narsa oʻzgarmaydi.</p>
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
      <TransferPhotosBlock />
      {counts.isPending && <SkeletonList rows={4} />}
      {counts.error && <ErrorState message={counts.error.message} onRetry={() => counts.refetch()} />}
      {counts.data && (
        <Block title="Faylga kiradi" flush testId="transfer-counts">
          <List label="Faylga kiradi">
            {LABELS.map(([key, label, sub]) => (
              <Row key={key} title={label} sub={sub?.(counts.data)} value={formatSum(counts.data[key])} />
            ))}
          </List>
        </Block>
      )}
      <div className="px-4 md:px-0">
        <Note>
          Faylda ism, telefon raqamlari va yozishmalar bor, begonaga bermang. Parol va kirish kodlari
          kirmaydi.
        </Note>
      </div>
    </>
  );
}
