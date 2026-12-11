import { X } from "lucide-react";

/** T-357: ish yoki maslahatni yashirish: son oshsa yoki 7 kunda hal bo'lmasa o'zi qaytadi */
export function HideButton({ title, onHide }: { title: string; onHide: () => void }) {
  return (
    <button
      type="button"
      onClick={onHide}
      aria-label={`Yashirish: ${title}`}
      title="Yashirish: yangisi qoʻshilsa yoki 7 kunda hal boʻlmasa yana chiqadi"
      className="tap flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-hint hover:bg-hint/10"
    >
      <X size={18} aria-hidden="true" />
    </button>
  );
}

export function RestoreHidden({ n, onRestore }: { n: number; onRestore: () => void }) {
  if (!n) return null;
  return (
    <button type="button" onClick={onRestore} className="min-h-11 text-sm font-semibold text-link">
      Yashirilganlarni koʻrsatish ({n})
    </button>
  );
}
