import type { AdminStudentRow } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Phone, Users } from "lucide-react";
import type { ReactNode } from "react";
import { formatDate, paidLabel } from "../../lib/labels";
import { api } from "../../lib/api";
import { Badge, Button, initials } from "../ui";
import { GroupSelect } from "./GroupSelect";
import { PhonesEdit } from "./PhonesEdit";

function Header({ s }: { s: AdminStudentRow }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span
        aria-hidden="true"
        className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-lg font-extrabold text-white"
      >
        {initials(s.fullName ?? s.telegramName)}
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="break-words text-xl font-extrabold">{s.fullName ?? s.telegramName}</h1>
        <p className="flex flex-wrap gap-x-4 text-sm text-hint">
          <span>{s.fullName ? `Telegram: ${s.telegramName}` : "Ismini hali yozmagan"}</span>
          {s.username && <span>@{s.username}</span>}
          <span>Roʻyxatdan: {formatDate(s.createdAt).slice(0, 10)}</span>
        </p>
      </div>
      <div className="flex basis-full flex-wrap gap-1 sm:basis-auto">
        {s.blocked && <Badge tone="danger">Bloklangan</Badge>}
        {!s.linked && <Badge tone="accent">Telegramʼga ulanmagan</Badge>}
        {s.acceptedAt ? (
          <Badge tone="success">{`Qabul qilingan ${formatDate(s.acceptedAt).slice(0, 10)}`}</Badge>
        ) : (
          <Badge tone="brand">Yangi</Badge>
        )}
      </div>
    </div>
  );
}

/** Kartadagi bitta ma'lumot katagi: kichik sarlavha va qiymat */
function Tile(p: { icon: ReactNode; label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div
      className={`min-w-0 space-y-1.5 xl:border-l xl:border-hint/15 xl:pl-4 xl:first:border-0 xl:first:pl-0 ${p.wide ? "sm:col-span-2" : ""}`}
    >
      <p className="flex items-center gap-1.5 text-xs font-semibold text-hint">
        {p.icon} {p.label}
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">{p.children}</div>
    </div>
  );
}

function Subscription({ s }: { s: AdminStudentRow }) {
  if (!s.acceptedAt) return <span className="text-hint">Hali qabul qilinmagan</span>;
  if (s.accessMode === "FREE") return <span className="font-semibold">Bepul kirish</span>;
  if (s.accessMode === "CLOSED") return <span className="font-semibold text-danger">Kirish yopiq</span>;
  return (
    <span className={`font-bold ${s.paidUntil ? "text-success" : "text-danger"}`}>
      {s.paidUntil ? `${formatDate(s.paidUntil).slice(0, 10)} gacha` : paidLabel(null)}
    </span>
  );
}

/**
 * O'quvchi kartasi sarlavhasi (T-295): avatar, ism, holat va uchta katak: telefonlar, guruh, obuna.
 * Qabul qilish, telefon va guruh shu yerda o'zgartiriladi (T-204, T-280)
 */
export function StudentCard({ s }: { s: AdminStudentRow }) {
  const qc = useQueryClient();
  const accept = useMutation({
    mutationFn: () => api.post(`/admin/students/${s.id}/accept`),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["students"] }),
        qc.invalidateQueries({ queryKey: ["student", s.id] }),
      ]),
  });
  return (
    <section className="card space-y-4" data-testid="student">
      <Header s={s} />
      <div className="grid gap-4 border-t border-hint/10 pt-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile icon={<Phone size={13} />} label="Telefon" wide>
          <PhonesEdit s={s} />
        </Tile>
        <Tile icon={<Users size={13} />} label="Guruh">
          <GroupSelect s={s} />
        </Tile>
        <Tile icon={<CalendarCheck size={13} />} label="Obuna">
          <Subscription s={s} />
        </Tile>
      </div>
      {!s.acceptedAt && (
        <Button onClick={() => accept.mutate()} busy={accept.isPending}>
          Qabul qilish
        </Button>
      )}
      {accept.error && <p className="text-sm text-danger">{accept.error.message}</p>}
    </section>
  );
}
