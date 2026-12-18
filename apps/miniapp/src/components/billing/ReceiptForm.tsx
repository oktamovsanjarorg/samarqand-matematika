import { formatSum, type BillingView } from "@samarqand/shared";
import { Block, Button, Field, Note } from "@samarqand/ui";
import { ImagePlus } from "lucide-react";
import { useEffect, useState } from "react";
import { useSubmitReceipt } from "../../lib/billing";
import { CardBox } from "./CardBox";
import { PlanPicker } from "./PlanPicker";

function usePreview(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

function FilePick({ file, onPick }: { file: File | null; onPick: (f: File | null) => void }) {
  const preview = usePreview(file);
  return (
    <label className="tap flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-ctl border-2 border-dashed border-field p-3 text-sub font-semibold text-link">
      {preview ? (
        <img src={preview} alt="Tanlangan chek" className="max-h-48 rounded-lg" />
      ) : (
        <>
          <ImagePlus size={26} aria-hidden /> Chek rasmini tanlash
        </>
      )}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Chek rasmi"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

/** Tarif, kartaga o'tkazish va chek rasmi (BR-B01) */
export function ReceiptForm({ view, base }: { view: BillingView; base: string }) {
  const [planId, setPlanId] = useState(view.plans[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const submit = useSubmitReceipt(base);
  const price = view.plans.find((p) => p.id === planId)?.priceUzs;
  // Karta sozlanmagan bo'lsa faqat naqd yo'li qoladi (BR-B09)
  if (!view.card || view.plans.length === 0) return null;

  return (
    <>
      <Block title="1. Tarifni tanlang">
        <PlanPicker plans={view.plans} value={planId} onChange={setPlanId} />
      </Block>
      <Block title={`2. Shu kartaga ${formatSum(price ?? 0)} soʻm oʻtkazing`}>
        <CardBox card={view.card} />
        {view.cardNote && (
          <p className="mt-3 whitespace-pre-line text-sub" data-testid="card-note">
            {view.cardNote}
          </p>
        )}
      </Block>
      <Block title="3. Chekni yuboring">
        <div className="space-y-3">
          <FilePick file={file} onPick={setFile} />
          <Field
            label="Izoh, ixtiyoriy"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
            placeholder="Izoh: kimning kartasidan"
          />
          <Button
            wide
            disabled={!file || !planId || submit.isPending}
            onClick={() => file && submit.mutate({ planId, file, note })}
          >
            Chekni yuborish
          </Button>
          {submit.error && (
            <div role="alert">
              <Note tone="bad">{submit.error.message}</Note>
            </div>
          )}
        </div>
      </Block>
    </>
  );
}
