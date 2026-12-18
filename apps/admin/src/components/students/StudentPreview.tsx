import { canTakeCash, type AdminStudentCard } from "@samarqand/shared";
import { Avatar, Block, Button } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { usePermissions } from "../../lib/permissions";
import { useBackState } from "../BackNav";
import { CashSheet } from "../billing/CashSheet";
import { AttendancePanjara, attendanceText } from "../student/AttendancePanjara";
import { ErrorState, SkeletonList } from "../ui";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex justify-between gap-3 text-sub">
      <span className="text-hint">{label}</span>
      <span className="text-right font-semibold">{children}</span>
    </p>
  );
}

function Facts({ c }: { c: AdminStudentCard }) {
  const last = c.offline[0];
  const { approved } = c.school.parents;
  return (
    <div className="space-y-2">
      {last && (
        <Fact label={last.title}>
          {last.score}, {last.place}-oʻrin
        </Fact>
      )}
      <Fact label="Ota-onasi">{approved ? `${approved} kishi ulangan` : "ulanmagan"}</Fact>
      <Fact label="Toʻlov">
        {c.paidUntil ? `${formatDate(c.paidUntil).slice(0, 10)} gacha` : "faol obuna yoʻq"}
      </Fact>
    </div>
  );
}

function Preview({ c }: { c: AdminStudentCard }) {
  const [paying, setPaying] = useState(false);
  const back = useBackState();
  const canPay = canTakeCash(usePermissions());
  const s = c.student;
  const name = s.fullName ?? s.telegramName;
  const rows = c.school.attendance;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Avatar id={s.id} name={name} large />
        <div className="min-w-0">
          <h2 className="break-words text-block">{name}</h2>
          <p className="text-sub text-hint">{s.groupName ?? "Guruhsiz"}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {s.linked && !s.blocked && (
          <Link
            to={`/messages/${s.id}`}
            className="tap inline-flex min-h-10 items-center rounded-ctl bg-soft px-3.5 text-sm font-semibold text-brand"
          >
            Xabar
          </Link>
        )}
        {canPay && (
          <Button size="sm" variant="secondary" onClick={() => setPaying(true)}>
            Toʻlov kiritish
          </Button>
        )}
      </div>
      {rows.length > 0 && (
        <>
          <AttendancePanjara rows={rows} side={20} />
          <p className="text-sub">{attendanceText(rows)}.</p>
        </>
      )}
      <Facts c={c} />
      <Link to={`/students/${s.id}`} state={back} className="inline-block text-sub font-semibold text-link">
        Toʻliq kartani ochish
      </Link>
      <CashSheet
        student={
          paying
            ? { id: s.id, name, groupName: s.groupName, paidUntil: c.paidUntil, price: c.priceUzs }
            : null
        }
        onClose={() => setPaying(false)}
      />
    </div>
  );
}

/** R-08 (panel-09): kompyuterda jadval yonidagi qisqa karta */
export function StudentPreview({ id }: { id: string }) {
  const card = useQuery({
    queryKey: ["student", id],
    queryFn: () => api.get<AdminStudentCard>(`/admin/students/${id}`),
  });
  return (
    <Block testId="student-preview">
      {card.isPending && <SkeletonList rows={3} />}
      {card.isError && <ErrorState message={card.error.message} onRetry={() => card.refetch()} />}
      {card.data && <Preview key={id} c={card.data} />}
    </Block>
  );
}
