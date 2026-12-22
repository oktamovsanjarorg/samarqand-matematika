import type { AdminStudentCard } from "@samarqand/shared";
import { Block, Note, Tag } from "@samarqand/ui";
import { CalendarCheck, ChevronRight, Smartphone, Users, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { discountText } from "../../lib/discount";
import { formatDate } from "../../lib/labels";
import { studentMark } from "../../lib/student-mark";
import { StatusSection, StudySection } from "../students/CardSections";
import { AttendancePanjara, attendanceText } from "./AttendancePanjara";
import type { StudentTab } from "./Tabs";

function paymentTag(c: AdminStudentCard) {
  if (c.student.accessMode === "FREE") return <Tag tone="ok">Bepul</Tag>;
  const off = discountText(c.student.discount);
  if (off && c.paidUntil)
    return <Tag tone="ok">{`${formatDate(c.paidUntil).slice(0, 10)} gacha, ${off}`}</Tag>;
  if (c.paidUntil) return <Tag tone="ok">{`${formatDate(c.paidUntil).slice(0, 10)} gacha`}</Tag>;
  const mark = studentMark({ ...c.student, linked: true, acceptedAt: c.student.acceptedAt ?? "" });
  if (c.student.archived && !c.student.expiredAt) return <Tag>toʻlov yoʻq</Tag>;
  return <Tag tone="bad">{c.student.expiredAt && mark ? mark.text : "toʻlov qilinmagan"}</Tag>;
}

function parentTag(c: AdminStudentCard) {
  const { approved, pending } = c.school.parents;
  if (pending) return <Tag tone="warn">{`${pending} ta tasdiq kutmoqda`}</Tag>;
  if (approved) return <Tag tone="ok">{`${approved} kishi ulangan`}</Tag>;
  return <Tag tone="warn">ulanmagan</Tag>;
}

function Tile(p: { icon: ReactNode; label: string; value: ReactNode; onClick?: () => void }) {
  const body = (
    <>
      <span className="text-brand">{p.icon}</span>
      <span className="min-w-0 flex-1 font-[550]">{p.label}</span>
      {p.value}
      {p.onClick && <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-hint" />}
    </>
  );
  const cls = "flex min-h-row w-full items-center gap-3 px-4 py-2.5 text-left";
  return (
    <li className="relative before:absolute before:left-[60px] before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden">
      {p.onClick ? (
        <button type="button" onClick={p.onClick} className={`tap ${cls}`}>
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

function Tiles({ c, open }: { c: AdminStudentCard; open: (t: StudentTab) => void }) {
  const seen = c.student.lastSeenAt;
  return (
    <ul className="bg-section md:rounded-block" data-testid="overview-tiles">
      <Tile
        icon={<Wallet size={20} />}
        label="Toʻlov"
        value={paymentTag(c)}
        onClick={() => open("billing")}
      />
      <Tile
        icon={<Users size={20} />}
        label="Ota-onasi"
        value={parentTag(c)}
        onClick={() => open("family")}
      />
      <Tile
        icon={<Smartphone size={20} />}
        label="Ilovaga oxirgi kirgani"
        value={<span className="text-sub font-semibold">{seen ? formatDate(seen) : "kirmagan"}</span>}
      />
    </ul>
  );
}

function Attendance({ c, open }: { c: AdminStudentCard; open: (t: StudentTab) => void }) {
  const rows = c.school.attendance;
  return (
    <Block
      title="Oxirgi 30 kun davomati"
      action={
        <button
          type="button"
          onClick={() => open("attendance")}
          aria-label="Davomatni ochish"
          className="tap min-h-9 text-sub font-semibold text-link"
        >
          <CalendarCheck size={18} aria-hidden="true" />
        </button>
      }
    >
      {rows.length ? (
        <div className="space-y-2">
          <AttendancePanjara rows={rows} side={26} />
          <p>{attendanceText(rows)}.</p>
        </div>
      ) : (
        <p className="text-sub text-hint">Hali belgilanmagan</p>
      )}
    </Block>
  );
}

/** Umumiy (T-299, R-08 panel-08): bir qarashda to'lov, ota-ona, davomat; ostida kirish holati va mavzu testlari */
export function StudentOverview({ c, open }: { c: AdminStudentCard; open: (t: StudentTab) => void }) {
  return (
    <>
      {!c.student.linked && (
        <div className="px-4 md:px-0" data-testid="connect-note">
          <Note tone="warn">
            <b>Oʻquvchi hali botga kirmagan.</b> Davomat va toʻlovlarni belgilayverishingiz mumkin. U botga
            kirib telefon raqamini ulashsa ({c.student.phone ?? "raqam kiritilmagan"}), hisobi shu yozuvga
            bogʻlanadi.
          </Note>
        </div>
      )}
      <Tiles c={c} open={open} />
      <Attendance c={c} open={open} />
      <StatusSection c={c} />
      <StudySection c={c} />
    </>
  );
}
