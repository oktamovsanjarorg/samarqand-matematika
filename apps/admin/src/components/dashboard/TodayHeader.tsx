import type { StaffPermission } from "@samarqand/shared";
import {
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  Megaphone,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { canOpen } from "../layout/nav";

const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];
const DAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

/** T-274: Toshkent vaqti bo'yicha "6-dekabr, shanba" */
export function todayLabel(now = new Date()): string {
  const t = new Date(now.getTime() + 5 * 3600_000);
  return `${t.getUTCDate()}-${MONTHS[t.getUTCMonth()]}, ${DAYS[t.getUTCDay()]}`;
}

interface Action {
  to: string;
  label: string;
  Icon: LucideIcon;
  teacherOnly?: boolean;
}

const ACTIONS: Action[] = [
  // Telefonda Davomat va To'lovlar pastki panelda ham bor: avval boshqa joyda yo'q amallar
  { to: "/students?add=1", label: "Oʻquvchi qoʻshish", Icon: UserPlus },
  { to: "/offline", label: "Offline natija", Icon: FileSpreadsheet },
  // T-116: e'lon faqat ustozdan
  { to: "/broadcast", label: "Eʼlon yuborish", Icon: Megaphone, teacherOnly: true },
  { to: "/attendance", label: "Davomat olish", Icon: ClipboardCheck },
  { to: "/payments", label: "Toʻlovlar", Icon: CreditCard },
];

/** T-274: bosh sahifa boshida bugungi sana va tezkor amallar (huquqi yo'q amal ko'rinmaydi) */
export function TodayHeader({ perms, teacher }: { perms: readonly StaffPermission[]; teacher: boolean }) {
  const actions = ACTIONS.filter((a) => canOpen(a.to, perms) && (teacher || !a.teacherOnly));
  return (
    <div className="space-y-3">
      {/* T-391: katta sarlavha o'rniga bitta kichik qator: "Bugun · 14-dekabr, dushanba" */}
      <div className="flex items-baseline gap-1.5 text-sm">
        <h1 className="font-extrabold">Bugun</h1>
        <span aria-hidden="true" className="text-hint">
          ·
        </span>
        <p className="font-semibold text-hint" data-testid="today-date">
          {todayLabel()}
        </p>
      </div>
      {actions.length > 0 && (
        <nav aria-label="Tezkor amallar" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {actions.map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              className="tap flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-hint/20 bg-section px-4 text-sm font-semibold hover:bg-hint/10"
            >
              <Icon size={16} className="text-brand" /> {label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
