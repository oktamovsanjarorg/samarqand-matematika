import type { DebtReviewRow } from "@samarqand/shared";
import { Phone } from "lucide-react";
import { shortDate } from "../../lib/debt";
import { StudentLink } from "../BackNav";

const cameText = (s: DebtReviewRow) => {
  if (!s.lastCame) return "Davomatda kelgani yoʻq";
  const often = s.came30 ? `, 30 kunda ${s.came30} marta` : "";
  return `Oxirgi kelgani: ${shortDate(s.lastCame)}${often}`;
};

/** Uzoq qarzdor (T-406): belgilash, qaror uchun dalillar va qo'ng'iroq */
export function ReviewRow(p: { s: DebtReviewRow; checked: boolean; onToggle: () => void }) {
  const { s } = p;
  const phone = s.phone ?? s.parentPhone;
  return (
    <li
      data-testid="review-student"
      className="relative flex items-center pr-2 before:absolute before:left-[52px] before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden"
    >
      <label className="grid min-h-[72px] w-[52px] shrink-0 cursor-pointer place-items-center self-stretch">
        <input
          type="checkbox"
          checked={p.checked}
          onChange={p.onToggle}
          aria-label={`${s.name}: belgilash`}
          className="h-5 w-5 accent-brand"
        />
      </label>
      <div className="min-w-0 flex-1 py-2.5">
        <StudentLink id={s.id} className="block break-words font-[550] leading-snug hover:underline">
          {s.name}
        </StudentLink>
        <p className="break-words text-sub text-danger">
          {s.paidBefore ? `${s.days} kun oʻtgan` : `${s.days} kundan beri toʻlov yoʻq`}, {s.groupName}
        </p>
        <p className="text-sub text-hint">{cameText(s)}</p>
      </div>
      {phone && (
        <a
          href={`tel:${phone}`}
          aria-label={s.phone ? `${s.name}: qoʻngʻiroq` : `${s.name}: ota-onasiga qoʻngʻiroq`}
          className="tap grid h-11 w-11 shrink-0 place-items-center text-brand"
        >
          <Phone size={19} aria-hidden="true" />
        </a>
      )}
    </li>
  );
}
