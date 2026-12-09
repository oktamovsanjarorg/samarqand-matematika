import type { AdminStudentCard } from "@samarqand/shared";
import { Eye, Phone } from "lucide-react";
import { useStaffView } from "../../lib/staff-view";
import { ParentInvite } from "../students/ParentInvite";

function Call({ phone, note }: { phone: string; note: string }) {
  return (
    <a href={`tel:${phone}`} className="flex items-center gap-1 font-semibold text-link">
      <Phone size={14} aria-hidden="true" /> {phone} <span className="font-normal text-hint">{note}</span>
    </a>
  );
}

/** T-351: ustoz shu o'quvchining ota-onasi ilovada nimani ko'rishini ochadi */
function ParentView({ studentId }: { studentId: string }) {
  const open = useStaffView();
  return (
    <button
      type="button"
      disabled={open.isPending}
      onClick={() => open.mutate({ view: "PARENT", studentId })}
      className="tap flex min-h-11 items-center gap-2 text-sm font-semibold text-link disabled:opacity-50"
    >
      <Eye size={18} aria-hidden="true" /> Ota-ona koʻradigan sahifani ochish
    </button>
  );
}

/** Ota-ona (T-299): ulanganlar (qo'ng'iroq havolasi bilan, T-123), ustoz yozgan raqamlar va ulash havolasi */
export function StudentParents({ c }: { c: AdminStudentCard }) {
  const s = c.student;
  const noted = s.notedParentPhones.filter((p) => !s.parentPhones.includes(p));
  const { approved, pending } = c.school.parents;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="card space-y-2" data-testid="parent-phones">
        <h2 className="font-extrabold">Ota-onalar</h2>
        <p className="text-sm text-hint">
          {approved} ta ulangan{pending ? `, ${pending} ta tasdiq kutmoqda (Ota-onalar boʻlimida)` : ""}
        </p>
        <div className="flex flex-col gap-1 text-sm">
          {s.parentPhones.map((p) => (
            <Call key={p} phone={p} note="ota-ona" />
          ))}
          {noted.map((p) => (
            <Call key={p} phone={p} note="ota-ona (botga kirmagan)" />
          ))}
          {!s.parentPhones.length && !noted.length && (
            <p className="text-hint">Raqam yoʻq. «Sozlamalar»da yozib qoʻyishingiz mumkin.</p>
          )}
        </div>
        <ParentView studentId={s.id} />
      </section>
      <ParentInvite studentId={s.id} name={s.fullName ?? s.telegramName} />
    </div>
  );
}
