import type { ChildView } from "@samarqand/shared";
import { CheckCircle2, ChevronDown, ChevronRight, Clock, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { useChildren } from "../../lib/parent";
import { useAuth } from "../../store/auth";

function ChildRow({ c }: { c: ChildView }) {
  const ok = c.status === "APPROVED";
  const body = (
    <>
      <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
      <span
        className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold ${
          ok ? "bg-success/10 text-success" : "bg-hint/10 text-hint"
        }`}
      >
        {ok ? <CheckCircle2 size={12} /> : <Clock size={12} />}
        {ok ? "Tasdiqlangan" : "Kutilmoqda"}
      </span>
      {ok && <ChevronRight size={18} className="shrink-0 text-hint" aria-hidden />}
    </>
  );
  // T-350: tasdiqlangan farzand bosilsa uning natijalari va o'sishi ochiladi
  return (
    <li data-testid="parent-child">
      {ok ? (
        <Link to={`/?child=${c.studentId}`} className="tap flex min-h-11 items-center gap-2 py-2">
          {body}
        </Link>
      ) : (
        <div className="flex min-h-11 items-center gap-2 py-2">{body}</div>
      )}
    </li>
  );
}

const NOTICES = [
  "Farzandingiz darsga kelmasa yoki kechiksa",
  "Haftalik test yopilganda: ball va oʻrin",
  "Mock imtihon yopilganda: ball va daraja",
  "Obuna tugashiga 3 kun qolganda",
  "Ulanish soʻrovi tasdiqlanganda yoki rad etilganda",
];

const STEPS = [
  "Farzandingiz botga /ota buyrugʻini yuboradi.",
  "Bot bergan havolani sizga joʻnatadi.",
  "Havolani ochib, telefon raqamingizni ulashasiz.",
  "Ustoz tasdiqlagach, farzand shu roʻyxatda chiqadi.",
];

/** Yana farzand ulash: kamdan-kam kerak, shuning uchun yopiq turadi; farzand yo'q bo'lsa ochiq */
function AddChild({ open }: { open: boolean }) {
  return (
    <details open={open} className="group border-t border-hint/15" data-testid="parent-add">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-semibold text-link [&::-webkit-details-marker]:hidden">
        <UserPlus size={18} aria-hidden />
        <span className="flex-1">Yana farzand ulash</span>
        <ChevronDown size={18} className="text-hint group-open:rotate-180" aria-hidden />
      </summary>
      <ol className="list-decimal space-y-1 pb-2 pl-5 text-sm">
        {STEPS.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </details>
  );
}

/** Ota-ona Profili (T-073, T-350): farzandlar, yana farzand ulash yo'li va bot xabarlari */
export function ParentProfile() {
  const q = useChildren();
  const children = q.data ?? [];
  // T-378: xodim farzand ulamaydi: bo'sh bo'lsa "ulanmagan" emas, tanlash yo'li
  const staff = useAuth((st) => !!st.user?.staffView);
  return (
    <>
      <section className="card pb-1" data-testid="parent-children">
        <h2 className="text-lg font-extrabold">Farzandlarim</h2>
        {q.isPending ? (
          <div className="skeleton my-2 h-11" aria-busy="true" />
        ) : children.length > 0 ? (
          <ul className="divide-y divide-hint/10">
            {children.map((c) => (
              <ChildRow key={c.studentId} c={c} />
            ))}
          </ul>
        ) : (
          <p className="pb-3 text-sm text-hint">
            {staff ? "Oʻquvchini Asosiy sahifada tanlang" : "Hali ulanmagan"}
          </p>
        )}
        {!q.isPending && !staff && <AddChild open={!children.length} />}
      </section>
      <section className="card space-y-2" data-testid="parent-notices">
        <h2 className="text-lg font-extrabold">Botdan keladigan xabarlar</h2>
        <ul className="divide-y divide-hint/10 text-sm">
          {NOTICES.map((n) => (
            <li key={n} className="py-2">
              {n}
            </li>
          ))}
        </ul>
        <p className="text-xs text-hint">Xabarlar faqat ustoz tasdiqlagan farzand boʻyicha keladi.</p>
      </section>
    </>
  );
}
