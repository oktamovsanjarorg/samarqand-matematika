import type { AdminStudentRow } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { formatDate, paidLabel } from "../../lib/labels";
import { Badge, Button } from "../ui";
import { GroupSelect } from "./GroupSelect";

function NameBlock({ s, link }: { s: AdminStudentRow; link: boolean }) {
  return (
    <div className="min-w-0">
      {link ? (
        <Link to={`/students/${s.id}`} className="font-bold text-link hover:underline">
          {s.fullName ?? s.telegramName}
        </Link>
      ) : (
        <p className="font-bold">{s.fullName ?? s.telegramName}</p>
      )}
      <p className="text-xs text-hint">
        {s.fullName ? `Telegram: ${s.telegramName}` : "Ismini hali yozmagan"}
        {s.username ? ` · @${s.username}` : ""}
      </p>
    </div>
  );
}

function Header({ s, link }: { s: AdminStudentRow; link: boolean }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <NameBlock s={s} link={link} />
      <div className="flex flex-wrap gap-1">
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

/** O'quvchi kartasi sarlavhasi: qabul qilish, telefonlar, guruh, obuna. Guruh shu yerda almashtiriladi (T-204) */
export function StudentCard({ s, link = false }: { s: AdminStudentRow; link?: boolean }) {
  const qc = useQueryClient();
  const done = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["students"] }),
      qc.invalidateQueries({ queryKey: ["student", s.id] }),
    ]);
  const accept = useMutation({
    mutationFn: () => api.post(`/admin/students/${s.id}/accept`),
    onSuccess: done,
  });
  const error = accept.error;

  return (
    <li className="card space-y-3" data-testid="student">
      <Header s={s} link={link} />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {s.phone ? (
          <a href={`tel:${s.phone}`} className="flex items-center gap-1 font-semibold text-link">
            <Phone size={14} /> {s.phone}
          </a>
        ) : (
          <span className="text-hint">Telefon yoʻq</span>
        )}
        {s.parentPhones.map((p) => (
          <a key={p} href={`tel:${p}`} className="flex items-center gap-1 font-semibold text-link">
            <Phone size={14} /> {p} <span className="font-normal text-hint">ota-ona</span>
          </a>
        ))}
        <GroupSelect s={s} />
        {/* T-110: pullik rejimdagi qabul qilingan o'quvchining obunasi */}
        {s.acceptedAt && s.accessMode === "AUTO" && (
          <Badge tone={s.paidUntil ? "success" : "danger"}>{paidLabel(s.paidUntil)}</Badge>
        )}
        <span className="text-xs text-hint">Roʻyxatdan: {formatDate(s.createdAt)}</span>
      </div>
      {!s.acceptedAt && (
        <Button onClick={() => accept.mutate()} busy={accept.isPending}>
          Qabul qilish
        </Button>
      )}
      {error && <p className="text-sm text-danger">{error.message}</p>}
    </li>
  );
}
