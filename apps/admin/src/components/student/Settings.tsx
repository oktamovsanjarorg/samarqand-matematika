import type { AdminStudentCard } from "@samarqand/shared";
import type { ReactNode } from "react";
import { loadSession } from "../../lib/session";
import { BlockControl } from "../students/BlockControl";
import { DeleteStudent } from "../students/DeleteStudent";
import { GroupSelect } from "../students/GroupSelect";
import { NameEdit } from "../students/NameEdit";
import { PhonesEdit } from "../students/PhonesEdit";

function Box({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-extrabold">{title}</h2>
        {hint && <p className="text-xs text-hint">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** Sozlamalar (T-299): ism (T-379), telefonlar, guruh, bloklash, o'chirish (faqat ustoz) */
export function StudentSettings({ c }: { c: AdminStudentCard }) {
  const s = c.student;
  return (
    <div className="grid gap-4 lg:grid-cols-2" data-testid="student-settings">
      <Box title="Ism-familiya" hint="Oʻquvchi ham Profilda oʻzi tuzata oladi, unda sizga xabar keladi">
        <NameEdit s={s} />
      </Box>
      <Box title="Telefonlar" hint="Oʻquvchi va ota-ona raqamlari; ota-ona raqami botga kirsa darhol ulanadi">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-testid="student-phones">
          <PhonesEdit s={s} />
        </div>
      </Box>
      <Box title="Guruh">
        <GroupSelect s={s} />
      </Box>
      <Box title="Bloklash">
        <BlockControl s={s} />
      </Box>
      {loadSession()?.user.role === "TEACHER" && (
        <Box title="Oʻchirish">
          <DeleteStudent s={s} />
        </Box>
      )}
    </div>
  );
}
