import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

/** Asosiy harakat kartasi: o'quvchi hozir nima qilishi kerak (bittasi, ko'zga tashlanadi) */
export function ActionCard(p: {
  to: string;
  kicker: string;
  title: string;
  meta: string;
  cta: string;
  Icon: LucideIcon;
  testId: string;
}) {
  return (
    <Link to={p.to} className="tap block rounded-card bg-brand p-4 text-white" data-testid={p.testId}>
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15">
          <p.Icon size={22} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-white/90">{p.kicker}</p>
          <p className="break-words text-lg font-extrabold leading-snug">{p.title}</p>
          <p className="text-sm text-white/90">{p.meta}</p>
        </div>
      </div>
      <span className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl bg-section font-bold text-brand">
        {p.cta} <ArrowRight size={18} aria-hidden />
      </span>
    </Link>
  );
}
