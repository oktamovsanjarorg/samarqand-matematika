import { EXPIRING_DAYS, type AdminStudentRow } from "@samarqand/shared";
import { ChevronRight } from "lucide-react";
import { formatDate, paidLabel } from "../../lib/labels";
import { Badge } from "../ui";
import { StudentLink } from "../BackNav";

const DAY_MS = 86_400_000;

/** Obuna belgisi: to'lanmagan yoki EXPIRING_DAYS kun ichida tugaydi ("Tugayotgan" ro'yxati, T-127); boshqa holatda yo'q */
function PaidBadge({ s }: { s: AdminStudentRow }) {
  if (!s.acceptedAt || s.accessMode !== "AUTO") return null;
  if (!s.paidUntil) return <Badge tone="danger">{paidLabel(null)}</Badge>;
  if (Date.parse(s.paidUntil) - Date.now() >= EXPIRING_DAYS * DAY_MS) return null;
  return <Badge tone="accent">{paidLabel(s.paidUntil)}</Badge>;
}

/** Faqat e'tibor kerak bo'lgan belgilar: oddiy holat ("ota-ona ✓", "yangi", yaxshi davomat) ko'rsatilmaydi */
function Badges({ s }: { s: AdminStudentRow }) {
  const a = s.attendance30;
  return (
    <div className="flex flex-wrap items-center gap-1 pt-1 empty:hidden">
      {s.blocked && <Badge tone="danger">bloklangan</Badge>}
      {!s.linked && <Badge tone="accent">Telegramʼga ulanmagan</Badge>}
      {s.parentsPending > 0 && s.parentPhones.length === 0 && <Badge tone="brand">ota-ona kutilmoqda</Badge>}
      <PaidBadge s={s} />
      {a.total > 0 && a.absent > a.total / 3 && (
        <Badge tone="danger">{`davomat ${a.present}/${a.total}`}</Badge>
      )}
    </div>
  );
}

/** Ro'yxat qatori: ism, telefon, guruh, oxirgi kirgan va belgilar; bosilsa o'quvchi kartasi (T-185) */
export function StudentRow({ s, showGroup }: { s: AdminStudentRow; showGroup: boolean }) {
  const info = [s.phone, s.username && `@${s.username}`, showGroup && (s.groupName ?? "guruhsiz")].filter(
    Boolean,
  );
  return (
    <li data-testid="student">
      <StudentLink id={s.id} className="tap flex items-center gap-3 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{s.fullName ?? s.telegramName}</p>
          <p className="truncate text-xs text-hint">{info.join(" · ") || "maʼlumot yoʻq"}</p>
          <p className="truncate text-[11px] text-hint">
            {s.lastSeenAt
              ? `oxirgi kirgan ${formatDate(s.lastSeenAt)}`
              : `roʻyxatdan ${formatDate(s.createdAt)}`}
          </p>
          <Badges s={s} />
        </div>
        <ChevronRight size={18} className="shrink-0 text-hint" />
      </StudentLink>
    </li>
  );
}
