import { useEffect, useState } from "react";
import { Button } from "../ui";

interface Draft {
  count: number;
  busy: boolean;
  error: string | null;
  savedTick: number;
  discard: () => void;
  save: () => Promise<boolean>;
}

/** Pastda yopishqoq panel: "N ta o'zgarish · Bekor qilish · Saqlash"; saqlangach qisqa "Saqlandi" xabari */
export function MonthSaveBar({ d }: { d: Draft }) {
  const [toast, setToast] = useState(false);
  useEffect(() => {
    if (!d.savedTick) return;
    setToast(true);
    const t = setTimeout(() => setToast(false), 3000);
    return () => clearTimeout(t);
  }, [d.savedTick]);
  return (
    <>
      {toast && (
        <p
          role="status"
          data-testid="month-saved"
          className="fixed inset-x-4 top-4 z-50 mx-auto w-fit rounded-xl bg-success px-4 py-2 text-sm font-semibold text-white shadow-xl"
        >
          ✅ Saqlandi
        </p>
      )}
      {d.error && (
        <p className="pt-2 text-sub text-danger" role="alert">
          Saqlanmadi, oʻzgarishlar joyida turibdi: {d.error}
        </p>
      )}
      {d.count > 0 && (
        <div
          data-testid="month-save-bar"
          className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-3 flex items-center gap-2 border-t border-hint/20 bg-section px-4 py-2 shadow-[0_-4px_12px_rgb(0_0_0/0.08)] lg:bottom-0"
        >
          <span className="min-w-0 flex-1 text-sm font-semibold">{d.count} ta oʻzgarish</span>
          <Button variant="secondary" onClick={d.discard} disabled={d.busy}>
            Bekor qilish
          </Button>
          <Button onClick={() => void d.save()} busy={d.busy}>
            💾 Saqlash
          </Button>
        </div>
      )}
    </>
  );
}

/** Saqlanmagan o'zgarish bilan boshqa oy, guruh yoki sahifaga o'tilganda: saqlash / tashlab ketish / qolish */
export function LeaveDialog({
  d,
  choice,
}: {
  d: Pick<Draft, "count" | "busy" | "error">;
  choice: { open: boolean; leave: (save: boolean) => Promise<void>; stay: () => void };
}) {
  const p = { count: d.count, busy: d.busy, error: d.error };
  if (!choice.open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-4 sm:place-items-center">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Saqlanmagan oʻzgarishlar"
        data-testid="leave-dialog"
        className="w-full max-w-sm space-y-3 rounded-2xl bg-section p-4 shadow-xl"
      >
        <p className="font-semibold">Saqlanmagan oʻzgarishlar bor. Saqlaysizmi?</p>
        <p className="text-sub text-hint">{p.count} ta katak oʻzgargan.</p>
        {p.error && (
          <p className="text-sub text-danger" role="alert">
            {p.error}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <Button onClick={() => void choice.leave(true)} busy={p.busy}>
            💾 Saqlash
          </Button>
          <Button variant="danger" onClick={() => void choice.leave(false)} disabled={p.busy}>
            Tashlab ketish
          </Button>
          <Button variant="ghost" onClick={choice.stay} disabled={p.busy}>
            Qolish
          </Button>
        </div>
      </div>
    </div>
  );
}
