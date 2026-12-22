import type { AdminStudentCard, AdminStudentRow } from "@samarqand/shared";
import { Block, List, Row, Sheet } from "@samarqand/ui";
import { Archive, Ban, Pencil, Trash2, UsersRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { loadSession } from "../../lib/session";
import { ArchiveSheet } from "../students/ArchiveSheet";
import { BlockControl } from "../students/BlockControl";
import { DeleteStudent } from "../students/DeleteStudent";
import { GroupSelect } from "../students/GroupSelect";
import { NameEdit } from "../students/NameEdit";
import { PhonesEdit } from "../students/PhonesEdit";

type Panel = "name" | "group" | "block" | "remove";

const PANELS: Record<Panel, { title: string; body: (s: AdminStudentRow) => ReactNode }> = {
  name: {
    title: "Ism va telefon",
    body: (s) => (
      <>
        <NameEdit s={s} />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-testid="student-phones">
          <PhonesEdit s={s} />
        </div>
        <p className="text-sub text-hint">
          Ismni oʻquvchi ham Profilda tuzata oladi, unda sizga xabar keladi. Ota-ona raqami botga kirsa darhol
          ulanadi.
        </p>
      </>
    ),
  },
  group: { title: "Guruhini almashtirish", body: (s) => <GroupSelect s={s} /> },
  block: { title: "Kirishini yopish", body: (s) => <BlockControl s={s} /> },
  remove: { title: "Oʻchirish", body: (s) => <DeleteStudent s={s} /> },
};

/** T-406 (BR-S14): qabul qilingan va hali arxivda bo'lmagan o'quvchida */
function ArchiveRow({ s }: { s: AdminStudentRow }) {
  const [asking, setAsking] = useState(false);
  if (!s.acceptedAt || s.archived) return null;
  const target = { id: s.id, name: s.fullName ?? s.telegramName, came30: s.attendance30.present };
  return (
    <>
      <Row
        title="Arxivlash"
        sub="Oʻqishni tugatgan yoki kelmay qoʻygan boʻlsa"
        icon={<Archive size={20} />}
        onClick={() => setAsking(true)}
      />
      <ArchiveSheet students={asking ? [target] : []} onClose={() => setAsking(false)} />
    </>
  );
}

/** Sozlash (T-299, R-08 panel-08): har amal alohida oynada; o'chirish faqat ustozga (BR-S08) */
export function StudentSettings({ c }: { c: AdminStudentCard }) {
  const s = c.student;
  const [open, setOpen] = useState<Panel | null>(null);
  const teacher = loadSession()?.user.role === "TEACHER";
  const phones = [s.phone ?? "Telefon yoʻq", ...s.notedParentPhones].join(", ");
  const panel = open && PANELS[open];
  return (
    <Block title="Sozlash" flush testId="student-settings">
      <List label="Sozlash">
        <Row
          title="Ism va telefon"
          sub={phones}
          icon={<Pencil size={20} />}
          onClick={() => setOpen("name")}
        />
        <Row
          title="Guruhini almashtirish"
          sub={s.groupName ?? "Guruhsiz"}
          icon={<UsersRound size={20} />}
          onClick={() => setOpen("group")}
        />
        <Row
          title="Kirishini yopish"
          sub={s.blocked ? "Hozir yopilgan" : "Ilova va bot ishlamay qoladi"}
          icon={<Ban size={20} />}
          onClick={() => setOpen("block")}
        />
        {teacher && <ArchiveRow s={s} />}
        {teacher && (
          <Row
            title={<span className="text-danger">Oʻquvchini oʻchirish</span>}
            sub="30 kun ichida tiklash mumkin"
            icon={<Trash2 size={20} />}
            onClick={() => setOpen("remove")}
          />
        )}
      </List>
      <Sheet open={!!panel} onClose={() => setOpen(null)} title={panel?.title ?? ""} testId="student-sheet">
        {panel?.body(s)}
      </Sheet>
    </Block>
  );
}
