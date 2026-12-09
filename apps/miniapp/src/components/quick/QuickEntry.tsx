import type { QuickSection } from "@samarqand/shared";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { nextBlank, questionsOf } from "../../lib/quick";
import { ChoiceButtons } from "./AnswerSheet";

/**
 * Tez kiritish (utest 3.3): qog'ozda yechgan o'quvchi javoblarni ko'chiradi. Katta tugmalar,
 * belgilagach keyingi bo'sh savolga o'zi o'tadi. Faqat variantli savollar; qolgani varaqada.
 */
export function QuickEntry(p: {
  sections: QuickSection[];
  answers: Record<string, string>;
  set: (q: number, v: string) => void;
}) {
  const list = questionsOf(p.sections).filter((x) => x.s.type === "choice");
  const [q, setQ] = useState(() => nextBlank(list, p.answers, 0) ?? list[0]?.q ?? 1);
  const i = list.findIndex((x) => x.q === q);
  const cur = list[i];
  if (!cur) return <p className="card text-sm text-hint">Variantli savol yoʻq: javoblarni varaqada yozing</p>;
  const pick = (qq: number, v: string) => {
    p.set(qq, v);
    if (v) setQ(nextBlank(list, { ...p.answers, [String(qq)]: v }, qq) ?? qq);
  };
  const go = (d: number) => setQ(list[Math.max(0, Math.min(list.length - 1, i + d))]?.q ?? q);
  return (
    <div className="card flex flex-col items-center gap-5 py-6" data-testid="quick-entry">
      <div className="flex w-full items-center justify-between">
        <button type="button" onClick={() => go(-1)} aria-label="Oldingi savol" className="tap p-3 text-hint">
          <ChevronLeft size={24} />
        </button>
        <p className="text-center">
          <span className="block text-4xl font-extrabold tabular-nums">{q}</span>
          <span className="text-xs text-hint">-savol · {list.length} tadan</span>
        </p>
        <button type="button" onClick={() => go(1)} aria-label="Keyingi savol" className="tap p-3 text-hint">
          <ChevronRight size={24} />
        </button>
      </div>
      <ChoiceButtons q={q} s={cur.s} value={p.answers[String(q)] ?? ""} set={pick} big />
      <p className="text-xs text-hint">Belgilagach keyingi boʻsh savolga oʻtadi</p>
    </div>
  );
}
