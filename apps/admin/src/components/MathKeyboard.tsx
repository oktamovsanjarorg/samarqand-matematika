import { Sigma, X } from "lucide-react";
import { useEffect, useState } from "react";
import { MATH_KEY_GROUPS, insertTex, type MathKey } from "../lib/math-keys";

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Maydon klaviaturadan foydalanadi: `data-math="text"` (Markdown + LaTeX, formula `$...$` ga o'raladi)
 * yoki `data-math="raw"` (javob maydoni: xom ifoda).
 */
const isMathField = (el: EventTarget | null): el is Field =>
  (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && !!el.dataset.math;

/** React boshqaradigan maydonga qiymat yozish: onChange odatdagidek ishlaydi */
function setFieldValue(el: Field, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

function press(el: Field, key: MathKey) {
  const sel = { start: el.selectionStart ?? el.value.length, end: el.selectionEnd ?? el.value.length };
  const r = insertTex(el.value, sel, key.tex, el.dataset.math === "text");
  setFieldValue(el, r.value);
  el.focus();
  // Darhol (kechiktirmasdan): keyingi bosilgan harf qavs ichiga tushsin. React qiymat bir xil bo'lgani uchun
  // maydonga qayta tegmaydi, kursor joyida qoladi
  el.setSelectionRange(r.caret, r.caret);
}

/** Oxirgi tanlangan formula maydoni (sahifa bo'yicha) */
function useLastField() {
  const [field, setField] = useState<Field | null>(null);
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      if (isMathField(e.target)) setField(e.target);
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);
  return field && field.isConnected ? field : null;
}

function Keys({ field, group }: { field: Field | null; group: number }) {
  return (
    <div className="grid grid-cols-6 gap-1 sm:grid-cols-8 lg:grid-cols-12">
      {(MATH_KEY_GROUPS[group]?.keys ?? []).map((key) => (
        <button
          key={key.title}
          type="button"
          title={key.title}
          aria-label={key.title}
          disabled={!field}
          // Fokus maydonda qoladi: kursor joyi yo'qolmaydi, telefonda klaviatura yopilmaydi
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => field && press(field, key)}
          className="tap min-h-11 rounded-lg border border-hint/20 bg-section px-1 text-sm font-semibold disabled:opacity-40"
        >
          {key.label}
        </button>
      ))}
    </div>
  );
}

/** T-331: matematik klaviatura. Pastda yopishib turadi, oxirgi tanlangan maydonga kursor joyiga yozadi */
export function MathKeyboard() {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState(0);
  const field = useLastField();
  const target = field?.getAttribute("aria-label");

  if (!open)
    return (
      <button
        type="button"
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => setOpen(true)}
        className="tap sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 ml-auto flex min-h-11 items-center gap-2 rounded-xl bg-brand px-3 text-sm font-semibold text-white shadow lg:bottom-4"
      >
        <Sigma size={16} /> Formula klaviaturasi
      </button>
    );
  return (
    <div
      role="group"
      aria-label="Formula klaviaturasi"
      className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 space-y-2 border-t border-hint/20 bg-surface/95 p-3 backdrop-blur lg:bottom-0 lg:mx-0 lg:rounded-xl lg:border"
    >
      <div className="flex items-center gap-1 overflow-x-auto">
        {MATH_KEY_GROUPS.map((g, i) => (
          <button
            key={g.title}
            type="button"
            aria-pressed={i === group}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => setGroup(i)}
            className={`tap min-h-10 shrink-0 rounded-lg px-3 text-xs font-semibold ${i === group ? "bg-brand text-white" : "text-hint"}`}
          >
            {g.title}
          </button>
        ))}
        <span className="flex-1" />
        <button
          type="button"
          aria-label="Klaviaturani yopish"
          onClick={() => setOpen(false)}
          className="tap p-2 text-hint"
        >
          <X size={18} />
        </button>
      </div>
      <Keys field={field} group={group} />
      <p className="text-xs text-hint" data-testid="math-target">
        {target ? `Yoziladi: ${target}` : "Avval formula yoziladigan maydonni bosing"}
      </p>
    </div>
  );
}
