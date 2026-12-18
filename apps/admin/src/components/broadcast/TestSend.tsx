import { useMutation } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { Draft } from "./draft";

/** "Menga sinov" (T-363): e'lon faqat ustozning o'z chatiga, aynan ketadigan ko'rinishda */
export function TestSend({ d, ready }: { d: Draft; ready: boolean }) {
  const test = useMutation({ mutationFn: () => api.post<{ sent: boolean }>("/admin/broadcast/test", d) });
  return (
    <>
      <button
        type="button"
        onClick={() => test.mutate()}
        disabled={!ready || test.isPending}
        className="tap min-h-11 self-center text-sub font-semibold text-link disabled:opacity-40"
      >
        Avval oʻzimga yuborib koʻrish
      </button>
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
