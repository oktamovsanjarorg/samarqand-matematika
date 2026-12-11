import { useMutation } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { Button } from "../ui";
import type { Draft } from "./draft";

/** "Menga sinov" (T-363): e'lon faqat ustozning o'z chatiga, aynan ketadigan ko'rinishda */
export function TestSend({ d, ready }: { d: Draft; ready: boolean }) {
  const test = useMutation({ mutationFn: () => api.post<{ sent: boolean }>("/admin/broadcast/test", d) });
  return (
    <>
      <Button variant="secondary" onClick={() => test.mutate()} busy={test.isPending} disabled={!ready}>
        Menga sinov
      </Button>
      {test.error && <p className="w-full text-sm text-danger">{test.error.message}</p>}
      {test.data && (
        <p role="status" className={`w-full text-sm ${test.data.sent ? "text-success" : "text-danger"}`}>
          {test.data.sent
            ? "Botdagi chatingizga yuborildi: koʻrib chiqing"
            : "Sizga yetmadi: botga /start yuborib, qayta urining"}
        </p>
      )}
    </>
  );
}
