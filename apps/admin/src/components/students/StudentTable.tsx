import type { AdminStudentRow } from "@samarqand/shared";
import { cx, Tag } from "@samarqand/ui";
import { useState } from "react";
import { Link } from "react-router-dom";
import { archiveText } from "../../lib/archive";
import { formatDate } from "../../lib/labels";
import { studentMark } from "../../lib/student-mark";
import { StudentLink } from "../BackNav";
import { StudentPreview } from "./StudentPreview";

const HEAD = ["Ism", "Guruh", "Telefon", "Davomat (30 kun)", "Toʻlov"];
const CELL = "px-3 py-2.5";

/** To'lov ustuni: muammo bo'lsa belgisi, aks holda qaysi kungacha to'langani */
function Status({ s }: { s: AdminStudentRow }) {
  const mark = studentMark(s);
  if (mark) return <Tag tone={mark.tone}>{mark.text}</Tag>;
  if (!s.paidUntil) return null;
  return <Tag tone="ok">{`${formatDate(s.paidUntil).slice(0, 10)} gacha`}</Tag>;
}

function Name({ s }: { s: AdminStudentRow }) {
  if (s.role === "PARENT")
    return (
      <Link to="/parents" className="hover:underline">
        {s.telegramName}
      </Link>
    );
  return (
    <StudentLink id={s.id} className="hover:underline">
      {s.fullName ?? s.telegramName}
    </StudentLink>
  );
}

const groupText = (s: AdminStudentRow) => {
  if (s.role === "PARENT") return `Farzandi: ${s.children.join(", ") || "ulanmagan"}`;
  return s.archived ? archiveText(s.archived) : (s.groupName ?? "guruhsiz");
};

function Row(p: { s: AdminStudentRow; active: boolean; onSelect: () => void }) {
  const { s } = p;
  const parent = s.role === "PARENT";
  const a = s.attendance30;
  return (
    <tr
      data-testid="student"
      data-role={parent ? "parent" : undefined}
      onClick={parent ? undefined : p.onSelect}
      aria-selected={p.active}
      className={cx("border-t border-line", !parent && "cursor-pointer", p.active && "bg-soft")}
    >
      <td className={cx(CELL, "font-[650]")}>
        <Name s={s} />
      </td>
      <td className={CELL}>{groupText(s)}</td>
      <td className={cx(CELL, "whitespace-nowrap text-hint")}>{s.phone ?? "—"}</td>
      <td className={CELL}>{a.total ? `${a.present}/${a.total}` : "—"}</td>
      <td className={CELL}>{parent ? <Tag>ota-ona</Tag> : <Status s={s} />}</td>
    </tr>
  );
}

/** R-08 (panel-09): kompyuterda jadval va yonida tanlangan o'quvchining qisqa kartasi */
export function StudentTable({ rows }: { rows: AdminStudentRow[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const selected = rows.find((s) => s.id === picked && s.role !== "PARENT");
  return (
    <div className="flex items-start gap-4">
      <section className="min-w-0 flex-1 overflow-x-auto rounded-block bg-section">
        <table className="w-full text-left text-sub">
          <thead>
            <tr className="text-cap text-hint">
              {HEAD.map((h) => (
                <th key={h} scope="col" className={cx(CELL, "font-semibold")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <Row key={s.id} s={s} active={s.id === selected?.id} onSelect={() => setPicked(s.id)} />
            ))}
          </tbody>
        </table>
      </section>
      {selected && (
        <div className="sticky top-4 w-72 shrink-0">
          <StudentPreview id={selected.id} />
        </div>
      )}
    </div>
  );
}
