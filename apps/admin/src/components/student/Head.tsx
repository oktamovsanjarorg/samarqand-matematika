import { canTakeCash, type AdminStudentCard } from "@samarqand/shared";
import { Avatar, Tag } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Banknote, MessageCircle, Pencil, Phone } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { discountText } from "../../lib/discount";
import { formatDate } from "../../lib/labels";
import { usePermissions } from "../../lib/permissions";
import { GroupLink } from "../BackNav";
import { NameForm } from "../students/NameEdit";
import { Button } from "../ui";

const ACTION =
  "tap inline-flex min-h-11 items-center gap-2 rounded-ctl bg-section px-3.5 text-sm font-semibold text-brand";

type Student = AdminStudentCard["student"];

function Flags({ s }: { s: Student }) {
  return (
    <p className="flex flex-wrap gap-1.5">
      {s.linked ? <Tag tone="ok">botda</Tag> : <Tag tone="warn">botga kirmagan</Tag>}
      {s.acceptedAt ? (
        <Tag>{`qabul qilingan ${formatDate(s.acceptedAt).slice(0, 10)}`}</Tag>
      ) : (
        <Tag>yangi</Tag>
      )}
      {s.archived && <Tag>arxivda</Tag>}
      {s.blocked && <Tag tone="bad">bloklangan</Tag>}
      {s.accessMode === "FREE" && <Tag tone="ok">bepul</Tag>}
      {s.accessMode !== "FREE" && s.discount && <Tag>{`chegirma ${discountText(s.discount)}`}</Tag>}
      {s.accessMode === "CLOSED" && <Tag tone="bad">kirish yopiq</Tag>}
    </p>
  );
}

function Who({ s, onRename }: { s: Student; onRename: () => void }) {
  const name = s.fullName ?? s.telegramName;
  return (
    <div className="flex items-center gap-3">
      <Avatar id={s.id} name={name} large />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-1">
          <h1 className="min-w-0 break-words text-title">{name}</h1>
          {/* T-381: ism yonida: ustoz qidirib yurmasin */}
          <button
            type="button"
            onClick={onRename}
            aria-label="Ismni tahrirlash"
            className="tap grid h-9 w-9 shrink-0 place-items-center text-hint"
          >
            <Pencil size={16} />
          </button>
        </div>
        <p className="text-sub text-hint">
          {s.groupId && s.groupName ? (
            <GroupLink id={s.groupId} className="font-semibold text-text">
              {s.groupName}
            </GroupLink>
          ) : (
            "Guruhsiz"
          )}
          {[
            s.phone ?? "Telefon yoʻq",
            s.username && `@${s.username}`,
            s.fullName && `Telegram: ${s.telegramName}`,
          ]
            .filter(Boolean)
            .map((t) => ` · ${t}`)}
        </p>
      </div>
    </div>
  );
}

function Actions({ s, onPay }: { s: Student; onPay: () => void }) {
  const canPay = canTakeCash(usePermissions());
  return (
    <div className="flex flex-wrap gap-2">
      {s.phone && (
        <a href={`tel:${s.phone}`} className={ACTION} aria-label={`Qoʻngʻiroq: ${s.phone}`}>
          <Phone size={18} aria-hidden="true" /> Qoʻngʻiroq
        </a>
      )}
      {s.linked && !s.blocked && (
        <Link to={`/messages/${s.id}`} className={ACTION} aria-label="Xabar yozish">
          <MessageCircle size={18} aria-hidden="true" /> Xabar
        </Link>
      )}
      {canPay && (
        <button type="button" className={ACTION} onClick={onPay}>
          <Banknote size={18} aria-hidden="true" /> Toʻlov
        </button>
      )}
    </div>
  );
}

function Accept({ s }: { s: Student }) {
  const qc = useQueryClient();
  const accept = useMutation({
    mutationFn: () => api.post(`/admin/students/${s.id}/accept`),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["students"] }),
        qc.invalidateQueries({ queryKey: ["student", s.id] }),
      ]),
  });
  if (s.acceptedAt) return null;
  return (
    <>
      <Button onClick={() => accept.mutate()} busy={accept.isPending}>
        Qabul qilish
      </Button>
      {accept.error && <p className="text-sub text-danger">{accept.error.message}</p>}
    </>
  );
}

/**
 * O'quvchi sahifasi tepasi (T-299, R-08 panel-08): kimligi, belgilar va uchta amal: qo'ng'iroq, xabar, to'lov.
 * Telefon va guruhni o'zgartirish "Oila" bo'limida
 */
export function StudentHead(p: { s: Student; onPay: () => void }): ReactNode {
  const [renaming, setRenaming] = useState(false);
  return (
    <section className="space-y-2.5 px-4 md:px-0" data-testid="student">
      <Who s={p.s} onRename={() => setRenaming(true)} />
      <Flags s={p.s} />
      {renaming && <NameForm s={p.s} onClose={() => setRenaming(false)} />}
      <Actions s={p.s} onPay={p.onPay} />
      <Accept s={p.s} />
    </section>
  );
}
