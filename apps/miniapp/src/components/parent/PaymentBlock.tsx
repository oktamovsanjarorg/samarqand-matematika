import type { ChildSummary } from "@samarqand/shared";
import { Block, List, Note, Row, Tag } from "@samarqand/ui";
import { ChevronRight, Wallet } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { formatDay } from "../../lib/me";
import { uzDate } from "../../lib/time";
import { useAuth } from "../../store/auth";

const MISSING = (a: ChildSummary["access"]) =>
  [
    !a.accepted && "ustoz qabul qilmagan",
    !a.parentApproved && "ota-ona tasdiqlanmagan",
    !a.paid && "toʻlov qilinmagan",
  ].filter(Boolean);

/** "DD.MM" → Toshkent sanasi bo'yicha "12-yanvargacha" */
const until = (iso: string) => {
  const [day, month] = formatDay(iso).split(".");
  return `${uzDate(`2000-${month}-${day}`)}gacha`;
};

/** BR-A04: to'liq kirish holati va to'lov muddati; yetishmayotgan qadam aniq yoziladi (T-070, T-121) */
export function PaymentBlock({ a, studentId }: { a: ChildSummary["access"]; studentId: string }) {
  // T-351: ustoz ko'rib turgan sahifada to'lov yo'q: chekni faqat ota-ona yuboradi
  const preview = useAuth((s) => s.user?.staffView?.preview);
  const navigate = useNavigate();
  const to = `/children/${studentId}/billing`;
  if (!a.full)
    return (
      <Block testId="child-access" title="Toʻlov">
        <div className="flex flex-col gap-2.5">
          <Note tone="warn">Pullik darslar yopiq: {MISSING(a).join(", ")}</Note>
          {!preview && (
            <Link
              to={to}
              className={`tap flex min-h-btn items-center justify-center rounded-ctl font-semibold ${
                a.paid ? "bg-soft text-brand" : "bg-brand text-white"
              }`}
            >
              {a.paid ? "Toʻlovlar" : "Toʻlov qilish"}
            </Link>
          )}
        </div>
      </Block>
    );
  return (
    <Block testId="child-access" flush>
      <List>
        <Row
          icon={<Wallet size={20} aria-hidden />}
          title="Toʻlov"
          onClick={preview ? undefined : () => navigate(to)}
          value={
            <span className="flex items-center gap-1.5">
              <Tag tone="ok">{a.paidUntil ? until(a.paidUntil) : "Hamma dars ochiq"}</Tag>
              {!preview && <ChevronRight size={18} className="text-hint" aria-hidden />}
            </span>
          }
        />
      </List>
    </Block>
  );
}
