import { EXPIRING_DAYS, type AdminDashboard } from "@samarqand/shared";
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  EyeOff,
  FileSpreadsheet,
  Image,
  MessageCircle,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useDismissed } from "../../lib/dismiss";
import { usePermissions } from "../../lib/permissions";
import { canOpen } from "../layout/nav";
import { HideButton, RestoreHidden } from "./HideButton";

interface Todo {
  /** Yashirish kaliti (T-357) */
  key: string;
  to: string;
  count: number;
  title: string;
  hint: string;
  Icon: LucideIcon;
}

const todos = (d: AdminDashboard): Todo[] =>
  (
    [
      {
        to: "/students?filter=new",
        count: d.todo.newStudents,
        title: "Yangi oʻquvchilar",
        hint: "Guruhga qoʻshing yoki guruhsiz qabul qiling",
        Icon: UserPlus,
      },
      {
        to: "/messages",
        count: d.todo.messages,
        title: "Javob kutayotgan xabarlar",
        hint: "Oʻquvchi va ota-onalarga javob yozing",
        Icon: MessageCircle,
      },
      {
        to: "/payments?view=cheklar",
        count: d.todo.pendingPayments,
        title: "Toʻlov cheklari",
        hint: "Chekni tekshirib tasdiqlang yoki rad eting",
        Icon: CreditCard,
      },
      {
        to: "/parents",
        count: d.todo.pendingParents,
        title: "Ota-ona soʻrovlari",
        hint: "Raqam va shubha belgilarini koʻrib tasdiqlang",
        Icon: Users,
      },
      ...d.todo.review.map((r) => ({
        to: `/weekly/${r.testId}/review`,
        count: r.count,
        title: `Yechimlar: ${r.title}`,
        hint: "Yozma yechim rasmlari bahoni kutyapti",
        Icon: Image,
      })),
      {
        // T-127: eslatish uchun: obunasi bir hafta ichida tugaydi va hali uzaytirilmagan
        to: "/students?filter=expiring",
        count: d.stats.expiringSoon,
        title: "Obunasi tugayotganlar",
        hint: `${EXPIRING_DAYS} kun ichida tugaydi: eslatib qoʻying`,
        Icon: CalendarClock,
      },
      {
        to: "/offline",
        count: d.todo.unmatchedOffline,
        title: "Moslanmagan offline natijalar",
        hint: "Qatorni oʻquvchiga biriktiring",
        Icon: FileSpreadsheet,
      },
    ] satisfies Omit<Todo, "key">[]
  )
    .filter((t) => t.count > 0)
    .map((t) => ({ ...t, key: t.to }));

function TodoCard({ t, onHide }: { t: Todo; onHide: () => void }) {
  return (
    <li className="card flex items-center gap-1 p-0 pr-1">
      <Link to={t.to} className="tap flex min-w-0 flex-1 items-center gap-3 p-4 pr-1" data-testid="todo">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <t.Icon size={20} />
        </span>
        {/* Telefonda tor: son sarlavha yonida, strelka faqat kengroq ekranda — izoh siqilmaydi */}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 font-bold">
            <span>{t.title}</span>
            <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-white tabular-nums">
              {t.count}
            </span>
          </p>
          <p className="text-sm text-hint">{t.hint}</p>
        </div>
        <ChevronRight size={18} className="hidden shrink-0 text-hint sm:block" />
      </Link>
      <HideButton title={t.title} onHide={onHide} />
    </li>
  );
}

/** Ustozni kutayotgan ishlar (T-061); ✕ bilan yashiriladi (T-357) */
export function TodoList({ d }: { d: AdminDashboard }) {
  const perms = usePermissions();
  // T-199: yordamchiga yopiq bo'limdagi ishlar ko'rsatilmaydi
  const list = useDismissed(
    "ish:",
    todos(d).filter((t) => canOpen(t.to, perms)),
  );
  const empty = list.hidden.length
    ? { Icon: EyeOff, text: `Kutayotgan ${list.hidden.length} ta ish yashirilgan`, tone: "text-hint" }
    : {
        Icon: CheckCircle2,
        text: "Hammasi joyida: hozircha kutayotgan ish yoʻq",
        tone: "text-success",
      };
  return (
    <section className="space-y-2" aria-label="Kutayotgan ishlar">
      <h2 className="font-bold">Kutayotgan ishlar</h2>
      {list.shown.length === 0 ? (
        <div className="card flex items-center gap-3" data-testid="todo-empty">
          <empty.Icon size={22} className={empty.tone} />
          <p className="font-semibold">{empty.text}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {list.shown.map((t) => (
            <TodoCard key={t.key} t={t} onHide={() => list.hide(t)} />
          ))}
        </ul>
      )}
      <RestoreHidden n={list.hidden.length} onRestore={list.restore} />
    </section>
  );
}
