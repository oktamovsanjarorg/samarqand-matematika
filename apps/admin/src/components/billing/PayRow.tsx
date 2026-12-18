import { formatSum, type PaymentStudentRow } from "@samarqand/shared";
import { Avatar, Button, Tag } from "@samarqand/ui";
import { Phone } from "lucide-react";
import { debtLine } from "../../lib/debt";
import { discountText } from "../../lib/discount";
import { tashkentToday } from "../../lib/groups";
import { formatDate } from "../../lib/labels";
import { StudentLink } from "../BackNav";

const METHOD = { CASH: "naqd", CARD: "karta" } as const;
const TONE = { bad: "text-danger", warn: "text-accent" } as const;

/** Qarzdorda: qarz holati va oxirgi yozuv; to'laganda yoki bepulda: guruh va oxirgi to'lov. T-398: chegirma */
function Info({ s }: { s: PaymentStudentRow }) {
  const group = [s.groupName ?? "Guruhsiz", discountText(s.discount)].filter(Boolean).join(", ");
  if (s.paidUntil || s.free) {
    const last = s.lastPayment;
    return (
      <>
        <span className="block truncate text-sub text-hint">{group}</span>
        {last && (
          <span className="block text-sub text-hint">
            Oxirgi toʻlov: {formatDate(last.at).slice(0, 10)}, {formatSum(last.amountUzs)} soʻm{" "}
            {METHOD[last.method]}
          </span>
        )}
      </>
    );
  }
  const line = debtLine(s, tashkentToday());
  const note = s.followUps[0]?.note;
  return (
    <>
      <span className={`block text-sub ${TONE[line.tone]}`}>
        {line.text}, {group}
      </span>
      {note && <span className="block truncate text-sub text-hint">{note}</span>}
    </>
  );
}

/**
 * R-08 (panel-10): ism butun qolgan kenglikda, o'ngda qo'ng'iroq (yozuvlar bilan) va "Naqd".
 * t1218: `onFollowUp` yo'q bo'lsa (to'lov statistikasi yashirin yordamchi) qarz bilan ishlash tugmasi chiqmaydi
 */
export function PayRow(p: { s: PaymentStudentRow; onCash: () => void; onFollowUp?: () => void }) {
  const { s } = p;
  return (
    <li
      data-testid="pay-student"
      className="relative flex min-h-row items-center gap-3 px-4 py-2.5 before:absolute before:left-[66px] before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden"
    >
      <Avatar id={s.id} name={s.name} />
      <span className="min-w-0 flex-1">
        <StudentLink id={s.id} className="block truncate font-[550] hover:underline">
          {s.name}
        </StudentLink>
        <Info s={s} />
      </span>
      {s.free && <Tag>Bepul</Tag>}
      {s.paidUntil && <Tag tone="ok">{`${formatDate(s.paidUntil).slice(0, 5)} gacha`}</Tag>}
      {!s.paidUntil && !s.free && p.onFollowUp && (
        <button
          type="button"
          onClick={p.onFollowUp}
          aria-label={`${s.name}: belgilash`}
          aria-haspopup="dialog"
          className="tap grid h-11 w-10 shrink-0 place-items-center text-brand"
        >
          <Phone size={19} aria-hidden="true" />
        </button>
      )}
      <Button size="sm" variant="secondary" onClick={p.onCash} aria-label={`${s.name}: naqd toʻlov`}>
        Naqd
      </Button>
    </li>
  );
}
