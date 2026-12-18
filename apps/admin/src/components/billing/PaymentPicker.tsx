import type { PaymentStudentRow } from "@samarqand/shared";
import { Avatar, EmptyState, Sheet } from "@samarqand/ui";
import { useDeferredValue, useState } from "react";
import { SearchBox } from "../SearchBox";
import { usePaymentStudents } from "./PaymentStudents";

const MAX_SHOWN = 30;

function Results({ query, onPick }: { query: string; onPick: (s: PaymentStudentRow) => void }) {
  const list = usePaymentStudents("all", query);
  if (!query) return <p className="text-sub text-hint">Ism yoki telefonning bir qismini yozing</p>;
  if (list.isPending) return <p className="text-sub text-hint">Qidirilmoqda…</p>;
  if (list.isError) return <p className="text-sub text-danger">{list.error.message}</p>;
  if (!list.data.length) return <EmptyState title="Hech kim topilmadi" hint="Faqat guruhdagilar chiqadi" />;
  return (
    <ul>
      {list.data.slice(0, MAX_SHOWN).map((s) => (
        <li key={s.id}>
          <button
            type="button"
            data-testid="pick-student"
            onClick={() => onPick(s)}
            aria-label={`${s.name}: naqd toʻlov`}
            className="tap flex min-h-row w-full items-center gap-3 text-left"
          >
            <Avatar id={s.id} name={s.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-[550]">{s.name}</span>
              <span className="block truncate text-sub text-hint">{s.groupName ?? "Guruhsiz"}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * "+" (To'lovlar sarlavhasi): o'quvchini tanlash oynasi. Qidiruv maydoni oynaning ichida va shu paytda
 * ko'rinib turadi, shuning uchun avtofokus (klaviatura) faqat maydon ko'ringanda ishlaydi.
 */
export function PaymentPicker(p: {
  open: boolean;
  onClose: () => void;
  onPick: (s: PaymentStudentRow) => void;
}) {
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());
  return (
    <Sheet open={p.open} onClose={p.onClose} title="Toʻlov kiritish" testId="payment-picker">
      <SearchBox
        value={q}
        onChange={setQ}
        autoFocus
        placeholder="Ism yoki telefon"
        label="Oʻquvchini tanlash"
      />
      <Results query={query} onPick={p.onPick} />
    </Sheet>
  );
}
