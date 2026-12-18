import { EXPIRING_DAYS, type AdminDashboard, type StaffPermission } from "@samarqand/shared";
import { Block, List } from "@samarqand/ui";
import {
  CalendarClock,
  CheckCircle2,
  EyeOff,
  FileSpreadsheet,
  Image,
  MessageCircle,
  Receipt,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useDismissed } from "../../lib/dismiss";
import { usePermissions } from "../../lib/permissions";
import { HideButton, RestoreHidden } from "../dashboard/HideButton";
import { canOpen } from "../layout/nav";
import { LinkRow } from "./LinkRow";

interface Todo {
  /** Yashirish kaliti (T-357) */
  key: string;
  to: string;
  count: number;
  /** Qisqa nom: yashirish tugmasi shu nom bilan */
  name: string;
  /** Ko'rinadigan matn: son bilan ("3 ta yangi oʻquvchi") */
  title: string;
  hint: string;
  Icon: LucideIcon;
  /** t1218: sahifadan tashqari huquq ("To'lovlar" ochiq, lekin cheklar va qarzdorlar faqat to'liq huquqda) */
  perm?: StaffPermission;
}

type Draft = Omit<Todo, "key" | "title"> & { title: (n: number) => string };

const drafts = (d: AdminDashboard): Draft[] => [
  {
    to: "/students/review",
    count: d.todo.newStudents,
    name: "Yangi oʻquvchilar",
    title: (n) => `${n} ta yangi oʻquvchi`,
    hint: "Guruhga qoʻshing yoki guruhsiz qabul qiling",
    Icon: UserPlus,
  },
  {
    to: "/messages",
    count: d.todo.messages,
    name: "Javob kutayotgan xabarlar",
    title: (n) => `${n} ta xabar javob kutyapti`,
    hint: "Oʻquvchi va ota-onalarga javob yozing",
    Icon: MessageCircle,
  },
  {
    to: "/payments?view=cheklar",
    count: d.todo.pendingPayments,
    name: "Toʻlov cheklari",
    title: (n) => `${n} ta toʻlov cheki`,
    hint: "Chekni tekshirib tasdiqlang yoki rad eting",
    Icon: Receipt,
    perm: "PAYMENTS",
  },
  {
    to: "/students/review#ota-ona",
    count: d.todo.pendingParents,
    name: "Ota-ona soʻrovlari",
    title: (n) => `${n} ta ota-ona soʻrovi`,
    hint: "Raqam va shubha belgilarini koʻrib tasdiqlang",
    Icon: Users,
  },
  ...d.todo.review.map((r) => ({
    to: `/weekly/${r.testId}/review`,
    count: r.count,
    name: `Yechimlar: ${r.title}`,
    title: (n: number) => `${n} ta yechim: ${r.title}`,
    hint: "Yozma yechim rasmlari bahoni kutyapti",
    Icon: Image,
  })),
  {
    // T-127: eslatish uchun: obunasi bir hafta ichida tugaydi va hali uzaytirilmagan
    to: "/payments?filter=expiring",
    count: d.stats.expiringSoon,
    name: "Toʻlov muddati tugayotganlar",
    title: (n) => `${n} kishining toʻlov muddati tugayapti`,
    hint: `${EXPIRING_DAYS} kun ichida tugaydi: eslatib qoʻying`,
    Icon: CalendarClock,
    perm: "PAYMENTS",
  },
  {
    to: "/tests",
    count: d.todo.unmatchedOffline,
    name: "Moslanmagan offline natijalar",
    title: (n) => `${n} ta offline natija moslanmagan`,
    hint: "Qatorni oʻquvchiga biriktiring",
    Icon: FileSpreadsheet,
  },
];

const todos = (d: AdminDashboard): Todo[] =>
  drafts(d)
    .filter((t) => t.count > 0)
    .map((t) => ({ ...t, title: t.title(t.count), key: t.to }));

function Empty({ hidden }: { hidden: number }) {
  const e = hidden
    ? { Icon: EyeOff, text: `Kutayotgan ${hidden} ta ish yashirilgan`, tone: "text-hint" }
    : { Icon: CheckCircle2, text: "Kutayotgan ish yoʻq", tone: "text-success" };
  return (
    <p className="flex min-h-row items-center gap-3 px-4 py-2.5 font-[550]" data-testid="todo-empty">
      <e.Icon size={20} className={`shrink-0 ${e.tone}`} aria-hidden="true" />
      {e.text}
    </p>
  );
}

/** Ustozni kutayotgan ishlar (T-061, R-06); ✕ bilan yashiriladi (T-357) */
export function TodoBlock({ d }: { d: AdminDashboard }) {
  const perms = usePermissions();
  // T-199: yordamchiga yopiq bo'limdagi ishlar ko'rsatilmaydi
  const list = useDismissed(
    "ish:",
    todos(d).filter((t) => canOpen(t.to, perms) && (!t.perm || perms.includes(t.perm))),
  );
  return (
    <Block title={list.shown.length ? "Kutayotgan ishlar" : undefined} flush testId="todos">
      {list.shown.length === 0 ? (
        <Empty hidden={list.hidden.length} />
      ) : (
        <List label="Kutayotgan ishlar">
          {list.shown.map((t) => (
            <LinkRow
              key={t.key}
              to={t.to}
              testId="todo"
              title={t.title}
              sub={t.hint}
              icon={<t.Icon size={20} aria-hidden="true" />}
              extra={<HideButton title={t.name} onHide={() => list.hide(t)} />}
            />
          ))}
        </List>
      )}
      {list.hidden.length > 0 && (
        <div className="border-t border-line px-4">
          <RestoreHidden n={list.hidden.length} onRestore={list.restore} />
        </div>
      )}
    </Block>
  );
}
