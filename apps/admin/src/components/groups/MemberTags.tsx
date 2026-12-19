import type { GroupStudent } from "@samarqand/shared";
import { Check, Clock, X } from "lucide-react";
import type { ReactNode } from "react";

type Step = "ok" | "wait" | "no";
const STYLE: Record<Step, string> = { ok: "text-success", wait: "text-accent", no: "text-hint" };
const ICON: Record<Step, ReactNode> = {
  ok: <Check size={12} strokeWidth={3} aria-hidden />,
  wait: <Clock size={12} aria-hidden />,
  no: <X size={12} strokeWidth={3} aria-hidden />,
};

/** Ota-ona: ulangan (soni bilan) ✓; so'rov kutilmoqda ◷; ulanmagan ✗ */
export function parentStep(s: GroupStudent): Step {
  if (s.parents > 0) return "ok";
  return s.parentsPending > 0 ? "wait" : "no";
}

const parentText = (s: GroupStudent) => {
  if (s.parents > 0) return s.parents > 1 ? `ota-ona: ${s.parents}` : "ota-ona";
  return s.parentsPending > 0 ? "ota-ona kutmoqda" : "ota-ona ulanmagan";
};

function Mark(p: { step: Step; kind: string; children: ReactNode }) {
  return (
    <span
      data-mark={p.kind}
      data-step={p.step}
      className={`inline-flex items-center gap-0.5 whitespace-nowrap ${STYLE[p.step]}`}
    >
      {ICON[p.step]}
      {p.children}
    </span>
  );
}

/** Guruh a'zosi ismi ostida ixcham belgilar: botda va ota-ona (to'lov o'ngdagi yorliqda, MemberPay) */
export function MemberTags({ s }: { s: GroupStudent }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 text-[12px] font-[550]" data-testid="member-tags">
      <Mark step={s.linked ? "ok" : "no"} kind="bot">
        {s.linked ? "botda" : "botda yoʻq"}
      </Mark>
      <Mark step={parentStep(s)} kind="parent">
        {parentText(s)}
      </Mark>
    </span>
  );
}
