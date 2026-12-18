import { billingOptionsInput, cardInput, type BillingCard, type BillingOptions } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { Button, SkeletonList } from "../ui";

const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";
const groups = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");

interface CardData {
  card: BillingCard | null;
  options: BillingOptions;
}

function Form({ initial }: { initial: BillingCard | null }) {
  const qc = useQueryClient();
  const [number, setNumber] = useState(initial ? groups(initial.number) : "");
  const [holder, setHolder] = useState(initial?.holder ?? "");
  const parsed = cardInput.safeParse({ number, holder });
  const save = useMutation({
    mutationFn: () => api.put<BillingCard>("/admin/billing-card", { number, holder }),
    onSuccess: (c) => qc.setQueryData<CardData>(["billing-card"], (d) => d && { ...d, card: c }),
  });
  return (
    <div className="space-y-3">
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-hint">Karta raqami</span>
        <input
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          inputMode="numeric"
          autoComplete="off"
          placeholder="8600 0000 0000 0000"
          className={field}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-hint">Karta egasi</span>
        <input
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
          autoComplete="off"
          className={field}
        />
      </label>
      <Button onClick={() => save.mutate()} busy={save.isPending} disabled={!parsed.success}>
        Kartani saqlash
      </Button>
      {save.isSuccess && <p className="text-sm text-success">Saqlandi</p>}
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
    </div>
  );
}

function OptionsForm({ initial }: { initial: BillingOptions }) {
  const qc = useQueryClient();
  const [online, setOnline] = useState(initial.online);
  const [note, setNote] = useState(initial.note);
  const valid = billingOptionsInput.safeParse({ online, note }).success;
  const save = useMutation({
    mutationFn: () => api.put<BillingOptions>("/admin/billing-options", { online, note }),
    onSuccess: (options) => qc.setQueryData<CardData>(["billing-card"], (d) => d && { ...d, options }),
  });
  return (
    <div className="space-y-3 border-t border-hint/15 pt-3">
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span className="min-w-0 text-sm font-semibold">Onlayn toʻlovni yoqish</span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Onlayn toʻlovni yoqish"
          checked={online}
          onChange={(e) => setOnline(e.target.checked)}
          className="h-6 w-11 shrink-0 accent-link"
        />
      </label>
      {!online && (
        <p className="text-sub text-hint">
          Oʻchiq: ilovada karta va chek yuborish koʻrinmaydi, API ham chek qabul qilmaydi. Naqd toʻlovni xodim
          kiritaveradi.
        </p>
      )}
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-hint">Izoh, ixtiyoriy</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          rows={3}
          placeholder="Toʻlovdan keyin chekni yuboring, izohga oʻquvchi ismini yozing"
          className={`${field} py-2`}
        />
        <span className="block text-right text-xs text-hint">{note.length}/300</span>
      </label>
      <Button onClick={() => save.mutate()} busy={save.isPending} disabled={!valid}>
        Sozlamani saqlash
      </Button>
      {save.isSuccess && <p className="text-sm text-success">Saqlandi</p>}
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
    </div>
  );
}

/** O'quvchilar pul o'tkazadigan karta (BR-B01). Faqat ustoz ko'radi va o'zgartiradi */
export function CardForm() {
  const card = useQuery({
    queryKey: ["billing-card"],
    queryFn: () => api.get<CardData>("/admin/billing-card"),
  });
  return (
    <section className="space-y-3 bg-section px-4 py-3.5 md:rounded-block">
      <div>
        <p className="text-sub text-hint">Oʻquvchi ilovada shu raqamni koʻradi va chekni yuboradi</p>
      </div>
      {card.isPending || !card.data ? (
        <SkeletonList rows={2} />
      ) : (
        <>
          <Form initial={card.data.card} />
          <OptionsForm initial={card.data.options} />
        </>
      )}
    </section>
  );
}
