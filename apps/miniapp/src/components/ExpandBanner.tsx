import { Maximize2, X } from "lucide-react";
import { useExpandOffer } from "../lib/fullscreen";

/** Kompyuterdagi Telegram'da Mini App tor oynada: bir bosishda to'liq ekranga o'tkazadi */
export function ExpandBanner() {
  const offer = useExpandOffer();
  if (!offer.show) return null;
  return (
    <div className="flex shrink-0 items-center gap-3 bg-brand/10 px-4 py-2" data-testid="expand-banner">
      <Maximize2 size={20} className="shrink-0 text-brand" aria-hidden />
      <p className="min-w-0 flex-1 text-sm font-semibold">Oyna kichkina — kattalashtiring</p>
      <button
        type="button"
        onClick={offer.expand}
        className="tap h-9 shrink-0 rounded-lg bg-brand px-3 text-sm font-semibold text-white"
      >
        Kengaytirish
      </button>
      <button
        type="button"
        onClick={offer.hide}
        aria-label="Yopish"
        className="tap grid size-9 shrink-0 place-items-center text-hint"
      >
        <X size={18} />
      </button>
    </div>
  );
}
