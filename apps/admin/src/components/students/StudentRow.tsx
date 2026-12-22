import type { AdminStudentRow } from "@samarqand/shared";
import { Avatar, Tag } from "@samarqand/ui";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { archiveText } from "../../lib/archive";
import { studentMark } from "../../lib/student-mark";
import { StudentLink } from "../BackNav";

const ROW = "tap flex min-h-row items-center gap-3 px-4 py-2.5";

function Body(p: { s: AdminStudentRow; title: string; sub: string; mark?: ReactNode }) {
  return (
    <>
      <Avatar id={p.s.id} name={p.title} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-[550]">{p.title}</span>
        <span className="block truncate text-sub text-hint">{p.sub}</span>
      </span>
      {p.mark}
    </>
  );
}

/** T-298: "Hammasi"dagi ota-ona qatori: farzandlari; batafsili ulanishlar sahifasida */
function ParentRow({ s }: { s: AdminStudentRow }) {
  const children = s.children.length ? `Farzandi: ${s.children.join(", ")}` : "Farzandi hali ulanmagan";
  return (
    <Link to="/parents" className={ROW}>
      <Body
        s={s}
        title={s.telegramName}
        sub={[children, s.phone].filter(Boolean).join(" · ")}
        mark={<Tag>ota-ona</Tag>}
      />
    </Link>
  );
}

/** Kichik ikkinchi qator: guruh; qidirilganda telefon va username ham (nega topilgani ko'rinsin) */
const subOf = (s: AdminStudentRow, showGroup: boolean, searching: boolean) =>
  [
    s.archived ? archiveText(s.archived) : showGroup && (s.groupName ?? "guruhsiz"),
    (searching || !showGroup) && (s.phone ?? "telefon yoʻq"),
    searching && s.username && `@${s.username}`,
  ]
    .filter(Boolean)
    .join(" · ");

/** R-08 (panel-07): ro'yxat qatori. Belgi faqat muammo bo'lsa; o'chirish kartaning ichida */
export function StudentRow(p: { s: AdminStudentRow; showGroup: boolean; searching: boolean }) {
  const { s } = p;
  const mark = studentMark(s);
  return (
    <li
      data-testid="student"
      data-role={s.role === "PARENT" ? "parent" : undefined}
      className="relative before:absolute before:left-[66px] before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden"
    >
      {s.role === "PARENT" ? (
        <ParentRow s={s} />
      ) : (
        <StudentLink id={s.id} className={ROW}>
          <Body
            s={s}
            title={s.fullName ?? s.telegramName}
            sub={subOf(s, p.showGroup, p.searching)}
            mark={mark && <Tag tone={mark.tone}>{mark.text}</Tag>}
          />
        </StudentLink>
      )}
    </li>
  );
}
