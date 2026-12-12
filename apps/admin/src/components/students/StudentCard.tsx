import type { AdminStudentRow } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Pencil, Phone } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../../lib/labels";
import { api } from "../../lib/api";
import { GroupLink } from "../BackNav";
import { Badge, Button, initials } from "../ui";
import { NameForm } from "./NameEdit";

function Meta({ s }: { s: AdminStudentRow }) {
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-hint">
      {s.groupId && s.groupName ? (
        <GroupLink id={s.groupId} className="font-semibold text-text hover:underline">
          {s.groupName}
        </GroupLink>
      ) : (
        <span className="font-semibold text-text">Guruhsiz</span>
      )}
      {s.phone ? (
        <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1 font-semibold text-link">
          <Phone size={14} aria-hidden="true" /> {s.phone}
        </a>
      ) : (
        <span>Telefon yoʻq</span>
      )}
      {s.username && <span>@{s.username}</span>}
      {s.fullName && <span>Telegram: {s.telegramName}</span>}
    </p>
  );
}

function Badges({ s }: { s: AdminStudentRow }) {
  return (
    <p className="mt-2 flex flex-wrap gap-1.5">
      {s.linked ? <Badge tone="success">botda</Badge> : <Badge tone="accent">botga kirmagan</Badge>}
      {s.acceptedAt ? (
        <Badge>{`qabul qilingan ${formatDate(s.acceptedAt).slice(0, 10)}`}</Badge>
      ) : (
        <Badge tone="brand">yangi</Badge>
      )}
      {s.blocked && <Badge tone="danger">bloklangan</Badge>}
      {s.accessMode === "FREE" && <Badge tone="success">bepul ochiq</Badge>}
      {s.accessMode === "CLOSED" && <Badge tone="danger">kirish yopiq</Badge>}
    </p>
  );
}

/**
 * O'quvchi sahifasi tepasi (T-299): kimligi bir qarashda: avatar, ism, guruh, telefon, belgilar.
 * Telefon va guruhni o'zgartirish "Sozlamalar" tabida. Qabul qilinmagan bo'lsa shu yerda qabul qilinadi
 */
export function StudentCard({ s }: { s: AdminStudentRow }) {
  const qc = useQueryClient();
  const [renaming, setRenaming] = useState(false);
  const accept = useMutation({
    mutationFn: () => api.post(`/admin/students/${s.id}/accept`),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["students"] }),
        qc.invalidateQueries({ queryKey: ["student", s.id] }),
      ]),
  });
  return (
    <section className="card space-y-3" data-testid="student">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="inline-flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full bg-brand text-xl font-extrabold text-white"
        >
          {initials(s.fullName ?? s.telegramName)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-1">
            <h1 className="min-w-0 break-words text-xl font-extrabold">{s.fullName ?? s.telegramName}</h1>
            {/* T-381: ism yonida: ustoz qidirib yurmasin */}
            <button
              type="button"
              onClick={() => setRenaming(true)}
              aria-label="Ismni tahrirlash"
              title="Ismni tahrirlash"
              className="tap -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-hint hover:bg-hint/10"
            >
              <Pencil size={16} />
            </button>
          </div>
          <Meta s={s} />
          <Badges s={s} />
        </div>
      </div>
      {renaming && <NameForm s={s} onClose={() => setRenaming(false)} />}
      {s.linked && !s.blocked && (
        <Link
          to={`/messages/${s.id}`}
          className="tap flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-link"
        >
          <MessageCircle size={18} aria-hidden="true" /> Xabar yozish
        </Link>
      )}
      {!s.acceptedAt && (
        <Button onClick={() => accept.mutate()} busy={accept.isPending}>
          Qabul qilish
        </Button>
      )}
      {accept.error && <p className="text-sm text-danger">{accept.error.message}</p>}
    </section>
  );
}
