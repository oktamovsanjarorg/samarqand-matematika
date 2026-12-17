import { Avatar, Sheet } from "@samarqand/ui";
import { formatDate } from "../../lib/labels";
import { CashPaymentForm } from "./CashPaymentForm";

export interface CashTarget {
  id: string;
  name: string;
  groupName?: string | null;
  paidUntil: string | null;
  /** T-291: guruh narxi */
  price?: number | null;
}

/** R-08 (panel-10): naqd to'lov pastdan oynada: summa va muddat tayyor, tugmada aniq summa */
export function CashSheet({ student, onClose }: { student: CashTarget | null; onClose: () => void }) {
  if (!student) return null;
  const sub = [
    student.groupName,
    student.paidUntil && `${formatDate(student.paidUntil).slice(0, 10)} gacha toʻlangan`,
  ].filter(Boolean);
  return (
    <Sheet open onClose={onClose} title="Naqd toʻlov" testId="member-cash">
      <div className="flex items-center gap-3">
        <Avatar id={student.id} name={student.name} />
        <div className="min-w-0">
          <p className="break-words font-[650]">{student.name}</p>
          {sub.length > 0 && <p className="text-sub text-hint">{sub.join(". ")}</p>}
        </div>
      </div>
      <CashPaymentForm studentId={student.id} paidUntil={student.paidUntil} price={student.price} />
    </Sheet>
  );
}
