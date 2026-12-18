import { EXPIRING_DAYS, TRASH_DAYS, type AdminStudentRow } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, Clock, X } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatDate, paidLabel } from "../../lib/labels";
import { loadSession } from "../../lib/session";
import { ConfirmDelete } from "../ConfirmDelete";
import { Avatar, Badge } from "../ui";
import { StudentLink } from "../BackNav";

const DAY_MS = 86_400_000;

type Step = "ok" | "wait" | "no";
const STEP_STYLE: Record<Step, string> = {
  ok: "bg-success/10 text-success",
  wait: "bg-accent/10 text-accent",
  no: "bg-hint/10 text-hint",
};
const STEP_ICON: Record<Step, ReactNode> = {
  ok: <Check size={11} strokeWidth={3} />,
  wait: <Clock size={11} />,
  no: <X size={11} />,
};

/** T-279: holat tegi: bajarilgan yashil ✓, kutilayotgan ◷, yo'q kulrang ✕ */
function Tag({ step, children }: { step: Step; children: ReactNode }) {
  return (
    <span
      data-step={step}
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${STEP_STYLE[step]}`}
    >
      {STEP_ICON[step]} {children}
    </span>
  );
}

/** To'lov tegi: pullik rejimdagi qabul qilingan o'quvchida; tugayotgan bo'lsa sanasi bilan */
function PayTag({ s }: { s: AdminStudentRow }) {
  if (!s.acceptedAt || s.accessMode !== "AUTO") return null;
  if (!s.paidUntil) return <Tag step="no">{paidLabel(null)}</Tag>;
  const soon = Date.parse(s.paidUntil) - Date.now() < EXPIRING_DAYS * DAY_MS;
  return <Tag step={soon ? "wait" : "ok"}>{`toʻlov ${formatDate(s.paidUntil).slice(0, 5)} gacha`}</Tag>;
}

/** Ota-ona: ulangan ✓; so'rov kutmoqda yoki ustoz raqamini yozgan (botga hali kirmagan, T-280) ◷; yo'q ✕ */
const parentStep = (s: AdminStudentRow): Step => {
  if (s.parentPhones.length > 0) return "ok";
  return s.parentsPending > 0 || s.notedParentPhones.length > 0 ? "wait" : "no";
};

/** T-298: bloklangan, bepul yoki kirish yopiq (yangilar alohida «Yangi» bo'limida) */
function StatusBadges({ s }: { s: AdminStudentRow }) {
  return (
    <>
      {s.role === "GUEST" && <Badge tone="accent">tasdiqlanmagan</Badge>}
      {s.blocked && <Badge tone="danger">bloklangan</Badge>}
      {s.acceptedAt && s.accessMode === "FREE" && <Badge tone="success">bepul</Badge>}
      {s.acceptedAt && s.accessMode === "CLOSED" && <Badge tone="danger">kirish yopiq</Badge>}
    </>
  );
}

/** T-279 (ustoz so'rovi 5, 10): o'quvchining umumiy holati bir qarashda. T-298: yangi va bepul ham */
function Tags({ s }: { s: AdminStudentRow }) {
  const a = s.attendance30;
  return (
    <div className="flex flex-wrap items-center gap-1" data-testid="student-tags">
      <StatusBadges s={s} />
      <Tag step={s.phone ? "ok" : "no"}>telefon</Tag>
      <Tag step={parentStep(s)}>
        {s.parentsPending > 0 && !s.parentPhones.length ? "ota-ona kutmoqda" : "ota-ona"}
      </Tag>
      <Tag step={s.linked ? "ok" : "no"}>{s.linked ? "botda" : "botga kirmagan"}</Tag>
      <PayTag s={s} />
      {a.total > 0 && (
        <Tag step={a.absent > a.total / 3 ? "no" : "ok"}>{`davomat ${a.present}/${a.total}`}</Tag>
      )}
    </div>
  );
}

/** Teglar yonida o'chirish (T-279, ustoz so'rovi 11): faqat ustoz, avval so'raladi (BR-S08) */
function RowDelete({ s }: { s: AdminStudentRow }) {
  const qc = useQueryClient();
  if (loadSession()?.user.role !== "TEACHER") return null;
  return (
    <ConfirmDelete
      label="Oʻchirish"
      testId="delete-student"
      path={`/admin/students/${s.id}`}
      confirmLabel="Ha, oʻchiraman"
      final={false}
      warning={
        <>
          «{s.fullName ?? s.telegramName}» oʻchirilsinmi? Natijalari, toʻlovlari va davomati bilan axlat
          qutisiga tushadi, {TRASH_DAYS} kun ichida tiklash mumkin.
        </>
      }
      onDone={() => qc.invalidateQueries({ queryKey: ["students"] })}
    />
  );
}

/** T-298: "Hammasi"dagi ota-ona qatori: farzandlari; batafsili "Ota-onalar" bo'limida */
function ParentRow({ s }: { s: AdminStudentRow }) {
  const name = [s.telegramName, s.username && `@${s.username}`].filter(Boolean).join(" ");
  return (
    <li data-testid="student" data-role="parent" className="py-3">
      <Link to="/parents" className="tap flex items-center gap-3">
        <Avatar name={s.telegramName} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="truncate font-semibold">{name}</span>
            <Badge tone="accent">ota-ona</Badge>
          </p>
          <p className="truncate text-xs text-hint">
            {s.children.length ? `Farzandi: ${s.children.join(", ")}` : "Farzandi hali ulanmagan"}
          </p>
          <p className="truncate text-[11px] text-hint">{s.phone ?? "telefon yoʻq"}</p>
        </div>
        <ChevronRight size={18} className="shrink-0 text-hint" />
      </Link>
    </li>
  );
}

/** Ro'yxat qatori: ism, telefon, guruh, oxirgi kirgan, holat teglari va o'chirish (T-185, T-279) */
export function StudentRow({ s, showGroup }: { s: AdminStudentRow; showGroup: boolean }) {
  if (s.role === "PARENT") return <ParentRow s={s} />;
  const info = [s.phone, s.username && `@${s.username}`, showGroup && (s.groupName ?? "guruhsiz")].filter(
    Boolean,
  );
  return (
    <li data-testid="student" className="space-y-1.5 py-3">
      <StudentLink id={s.id} className="tap flex items-center gap-3">
        <Avatar name={s.fullName ?? s.telegramName} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{s.fullName ?? s.telegramName}</p>
          <p className="truncate text-xs text-hint">{info.join(" · ") || "maʼlumot yoʻq"}</p>
          <p className="truncate text-[11px] text-hint">
            {s.lastSeenAt
              ? `oxirgi kirgan ${formatDate(s.lastSeenAt)}`
              : `roʻyxatdan ${formatDate(s.createdAt)}`}
          </p>
        </div>
        <ChevronRight size={18} className="shrink-0 text-hint" />
      </StudentLink>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <Tags s={s} />
        <RowDelete s={s} />
      </div>
    </li>
  );
}
