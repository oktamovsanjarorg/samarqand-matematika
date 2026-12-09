import type { ChildOpenTest, ChildSummary } from "@samarqand/shared";
import { CheckCircle2, Clock, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { formatStamp } from "../../lib/time";
import { useAuth } from "../../store/auth";

const OPEN_STATUS: Record<ChildOpenTest["status"], { text: string; tone: string }> = {
  submitted: { text: "Topshirdi", tone: "text-success" },
  started: { text: "Boshlagan, hali topshirmagan", tone: "text-accent" },
  not_started: { text: "Hali boshlamagan", tone: "text-danger" },
};

/** T-121: ota-ona chekni o'zi yuboradi (BR-B07). To'lanmagan bo'lsa asosiy tugma, aks holda oddiy havola */
function PayLink({ studentId, label, main }: { studentId: string; label: string; main?: boolean }) {
  // T-351: ustoz ko'rib turgan sahifada to'lov yo'q: chekni faqat ota-ona yuboradi
  if (useAuth((s) => s.user?.staffView?.preview)) return null;
  return (
    <Link
      to={`/children/${studentId}/billing`}
      className={`tap flex min-h-11 items-center justify-center text-sm font-bold ${
        main ? "rounded-xl bg-brand px-4 text-white" : "shrink-0 text-link"
      }`}
    >
      {label}
    </Link>
  );
}

/** BR-A04: to'liq kirish holati va obuna muddati; yetishmayotgan qadam aniq yoziladi */
function Access({ a, studentId }: { a: ChildSummary["access"]; studentId: string }) {
  if (a.full)
    return (
      <div className="flex items-center justify-between gap-3" data-testid="child-access">
        <p className="flex items-center gap-2 text-sm">
          <CheckCircle2 size={18} className="shrink-0 text-success" aria-hidden />
          {a.paidUntil
            ? `Obuna faol: ${formatStamp(a.paidUntil).split(",")[0]} gacha`
            : "Barcha darslar ochiq"}
        </p>
        <PayLink studentId={studentId} label={a.paidUntil ? "Obunani uzaytirish" : "Toʻlovlar"} />
      </div>
    );
  const missing = [
    !a.accepted && "ustoz qabul qilmagan",
    !a.parentApproved && "ota-ona tasdiqlanmagan",
    !a.paid && "toʻlov qilinmagan",
  ].filter(Boolean);
  return (
    <div className="space-y-3" data-testid="child-access">
      <p className="flex items-start gap-2 text-sm">
        <Lock size={18} className="mt-px shrink-0 text-danger" aria-hidden />
        <span>Pullik darslar yopiq: {missing.join(", ")}</span>
      </p>
      <PayLink studentId={studentId} label={a.paid ? "Toʻlovlar" : "Obunani toʻlash"} main={!a.paid} />
    </div>
  );
}

/** Hozir ochiq testlar (T-138): muddatdan oldin eslatish uchun; ball oyna yopilgach (BR-W08) */
function OpenTests({ rows }: { rows: ChildOpenTest[] }) {
  if (!rows.length) return null;
  return (
    <div className="border-t border-hint/15 pt-3">
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <Clock size={18} className="text-accent" aria-hidden /> Hozir ochiq testlar
      </h3>
      <ul className="divide-y divide-hint/10 pl-[26px] text-sm">
        {rows.map((t) => (
          <li key={t.id} className="py-2" data-testid="child-open-test">
            <p className="font-semibold">
              {t.kind === "mock" ? "Mock: " : "Haftalik: "}
              {t.title}
            </p>
            <p className="flex flex-wrap justify-between gap-x-3 text-xs">
              <span className={`font-semibold ${OPEN_STATUS[t.status].tone}`}>
                {OPEN_STATUS[t.status].text}
              </span>
              <span className="text-hint">{formatStamp(t.closesAt)} gacha</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ota-onadan ish kutadigan narsalar bitta joyda (T-350): obuna va muddati yaqin testlar */
export function ChildNotices({ s, studentId }: { s: ChildSummary; studentId: string }) {
  return (
    <section className="card space-y-3 py-3" aria-label="Obuna va ochiq testlar">
      <Access a={s.access} studentId={studentId} />
      <OpenTests rows={s.open} />
    </section>
  );
}
