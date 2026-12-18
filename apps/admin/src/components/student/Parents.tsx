import type { AdminStudentCard } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { Eye, Phone } from "lucide-react";
import { loadSession } from "../../lib/session";
import { useStaffView } from "../../lib/staff-view";
import { ParentInvite } from "../students/ParentInvite";

function Call({ phone, note }: { phone: string; note: string }) {
  return (
    <a href={`tel:${phone}`} className="flex min-h-11 items-center gap-2 font-semibold text-link">
      <Phone size={16} aria-hidden="true" /> {phone} <span className="font-normal text-hint">{note}</span>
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

/** Ega: ilovani AYNAN shu o'quvchi ko'rgandek ochadi (faqat o'qish, 30 daqiqa, jurnalga yoziladi) */
export function StudentView({ studentId }: { studentId: string }) {
  const open = useStaffView();
  if (loadSession()?.user.role !== "TEACHER") return null;
  return (
    <button
      type="button"
      data-testid="open-as-student"
      disabled={open.isPending}
      onClick={() => open.mutate({ view: "STUDENT", studentId })}
      className="tap mx-4 flex min-h-11 items-center gap-2 text-sm font-semibold text-link disabled:opacity-50 md:mx-0"
    >
      <Eye size={18} aria-hidden="true" /> Ilovani oʻquvchi koʻzi bilan ochish (faqat koʻrish)
    </button>
  );
}

/** Ota-ona (T-299): ulanganlar (qo'ng'iroq havolasi bilan, T-123), ustoz yozgan raqamlar va ulash havolasi */
export function StudentParents({ c }: { c: AdminStudentCard }) {
  const s = c.student;
  const noted = s.notedParentPhones.filter((p) => !s.parentPhones.includes(p));
  const { approved, pending } = c.school.parents;
  return (
    <>
      <Block title="Ota-onasi" testId="parent-phones">
        <p className="text-sub text-hint">
          {approved} ta ulangan{pending ? `, ${pending} ta tasdiq kutmoqda (Koʻrib chiqishda)` : ""}
        </p>
        {s.parentPhones.map((p) => (
          <Call key={p} phone={p} note="ota-ona" />
        ))}
        {noted.map((p) => (
          <Call key={p} phone={p} note="ota-ona (botga kirmagan)" />
        ))}
        {!s.parentPhones.length && !noted.length && (
          <p className="text-sub text-hint">Raqam yoʻq. «Ism va telefon»da yozib qoʻyishingiz mumkin.</p>
        )}
        <ParentView studentId={s.id} />
      </Block>
      <ParentInvite studentId={s.id} name={s.fullName ?? s.telegramName} />
    </>
  );
}
