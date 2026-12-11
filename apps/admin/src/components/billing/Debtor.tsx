import {
  FOLLOW_UP_LABELS,
  FOLLOW_UP_NOTE_MAX,
  promiseBroken,
  type FollowUpInput,
  type FollowUpView,
  type PaymentStudentRow,
} from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { tashkentToday } from "../../lib/groups";
import { formatDate } from "../../lib/labels";
import { Badge, Button } from "../ui";

/** "2026-12-20" → "20.12" */
const short = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`;

export const latestPromise = (s: PaymentStudentRow) => s.followUps.find((f) => f.kind === "PROMISE") ?? null;

function Line({ f }: { f: FollowUpView }) {
  return (
    <li className="text-xs text-hint">
      {formatDate(f.createdAt).slice(0, 5)} · {FOLLOW_UP_LABELS[f.kind]}
      {f.promisedAt && `: ${short(f.promisedAt)}`}
      {f.note && ` · ${f.note}`}
      {f.by && ` (${f.by})`}
    </li>
  );
}

type Kind = FollowUpInput["kind"];
const FORMS: { kind: Kind; label: string; note: string }[] = [
  { kind: "CALL", label: "Qoʻngʻiroq qildim", note: "Nima dedi (ixtiyoriy)" },
  { kind: "PROMISE", label: "Vaʼda berdi", note: "Izoh (ixtiyoriy)" },
  { kind: "REASON", label: "Sababi", note: "Nega toʻlamagan" },
];

function KindPick({ value, onChange }: { value: Kind; onChange: (k: Kind) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Nima qilindi">
      {FORMS.map((x) => (
        <Button
          key={x.kind}
          variant={value === x.kind ? "primary" : "secondary"}
          aria-pressed={value === x.kind}
          onClick={() => onChange(x.kind)}
        >
          {x.label}
        </Button>
      ))}
    </div>
  );
}

function FollowUpForm({ s, onDone }: { s: PaymentStudentRow; onDone: () => void }) {
  const [kind, setKind] = useState<Kind>("CALL");
  const [note, setNote] = useState("");
  const [day, setDay] = useState("");
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () =>
      api.post(`/admin/payments/students/${s.id}/follow-ups`, {
        kind,
        note,
        ...(kind === "PROMISE" ? { promisedAt: day } : {}),
      }),
    onSuccess: () => {
      onDone();
      return qc.invalidateQueries({ queryKey: ["payments", "students"] });
    },
  });
  const ready = kind === "CALL" || (kind === "PROMISE" ? !!day : !!note.trim());
  const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";
  return (
    <form
      className="order-last basis-full space-y-2 rounded-xl border border-hint/15 p-3"
      data-testid="follow-up-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) save.mutate();
      }}
    >
      <KindPick value={kind} onChange={setKind} />
      {kind === "PROMISE" && (
        <label className="block space-y-1 text-sm">
          <span className="font-semibold">Qaysi kuni toʻlaydi</span>
          <input
            type="date"
            min={tashkentToday()}
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className={field}
          />
        </label>
      )}
      <input
        value={note}
        maxLength={FOLLOW_UP_NOTE_MAX}
        onChange={(e) => setNote(e.target.value)}
        placeholder={FORMS.find((x) => x.kind === kind)?.note}
        aria-label="Izoh"
        className={field}
      />
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
      <Button type="submit" busy={save.isPending} disabled={!ready}>
        Saqlash
      </Button>
    </form>
  );
}

/** Qarzdor qatori osti (T-361, BR-B10): qo'ng'iroq, va'da holati, yozuvlar va yangi yozuv */
export function Debtor({ s }: { s: PaymentStudentRow }) {
  const [open, setOpen] = useState(false);
  const promise = latestPromise(s);
  const broken = promiseBroken(promise, tashkentToday());
  return (
    <div
      className="order-last flex basis-full flex-wrap items-center gap-x-4 gap-y-1 pl-10"
      data-testid="debtor"
    >
      {s.phone && (
        <a
          href={`tel:${s.phone}`}
          aria-label={`${s.name}: qoʻngʻiroq`}
          className="flex min-h-9 items-center gap-1 font-semibold text-link"
        >
          <Phone size={14} aria-hidden="true" /> Qoʻngʻiroq
        </a>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${s.name}: belgilash`}
        onClick={() => setOpen((v) => !v)}
        className="min-h-9 font-semibold text-link"
      >
        Belgilash
      </button>
      {promise?.promisedAt && (
        <Badge tone={broken ? "danger" : "accent"}>
          {broken
            ? `Vaʼda muddati oʻtdi: ${short(promise.promisedAt)}`
            : `${short(promise.promisedAt)} gacha vaʼda berdi`}
        </Badge>
      )}
      {!s.reachable && <Badge>botda yoʻq</Badge>}
      {s.followUps.length > 0 && (
        <ul className="basis-full space-y-0.5">
          {s.followUps.slice(0, open ? 5 : 2).map((f) => (
            <Line key={f.id} f={f} />
          ))}
        </ul>
      )}
      {open && <FollowUpForm s={s} onDone={() => setOpen(false)} />}
    </div>
  );
}
