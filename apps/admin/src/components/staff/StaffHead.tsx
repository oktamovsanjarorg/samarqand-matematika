import type { StaffRow } from "@samarqand/shared";
import { Avatar, Tag } from "@samarqand/ui";
import { Banknote, MessageCircle, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { formatDate } from "../../lib/labels";

const ACTION =
  "tap inline-flex min-h-11 items-center gap-2 rounded-ctl bg-section px-3.5 text-sm font-semibold text-brand";

function Action(p: {
  href?: string;
  onClick?: () => void;
  icon: ReactNode;
  children: string;
  label?: string;
}) {
  if (p.href)
    return (
      <a href={p.href} className={ACTION} aria-label={p.label}>
        {p.icon} {p.children}
      </a>
    );
  return (
    <button type="button" className={ACTION} onClick={p.onClick}>
      {p.icon} {p.children}
    </button>
  );
}

/**
 * Yordamchi kartasi tepasi (t1218): kim, qanday holatda va uchta tez amal: qo'ng'iroq, xabar, oylik berish.
 * Amallar faqat bor ma'lumotga qarab chiqadi (telefon yo'q bo'lsa "Qo'ng'iroq" yo'q)
 */
export function StaffHead({ r, onPay }: { r: StaffRow; onPay: () => void }): ReactNode {
  const teacher = r.role === "TEACHER";
  const contact = [r.phone ?? "Telefon yoʻq", r.username && `@${r.username}`].filter(Boolean).join(" · ");
  return (
    <section className="space-y-2.5 px-4 md:px-0" data-testid="staff-head">
      <div className="flex items-center gap-3">
        <Avatar id={r.id} name={r.name} large />
        <div className="min-w-0 flex-1">
          <h1 className="min-w-0 break-words text-title">{r.name}</h1>
          <p className="text-sub text-hint">{contact}</p>
        </div>
      </div>
      <p className="flex flex-wrap gap-1.5">
        <Tag tone={teacher ? "ok" : "neutral"}>{teacher ? "Ustoz" : "Yordamchi"}</Tag>
        {r.lastSeenAt ? (
          <Tag>{`oxirgi kirish ${formatDate(r.lastSeenAt)}`}</Tag>
        ) : (
          <Tag tone="warn">hali kirmagan</Tag>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {r.phone && (
          <Action
            href={`tel:${r.phone}`}
            icon={<Phone size={18} aria-hidden="true" />}
            label={`Qoʻngʻiroq: ${r.phone}`}
          >
            Qoʻngʻiroq
          </Action>
        )}
        {r.username && (
          <Action href={`https://t.me/${r.username}`} icon={<MessageCircle size={18} aria-hidden="true" />}>
            Xabar
          </Action>
        )}
        {!teacher && (
          <Action onClick={onPay} icon={<Banknote size={18} aria-hidden="true" />}>
            Oylik berish
          </Action>
        )}
      </div>
    </section>
  );
}
