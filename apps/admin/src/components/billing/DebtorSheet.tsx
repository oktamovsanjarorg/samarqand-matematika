import {
  FOLLOW_UP_LABELS,
  FOLLOW_UP_NOTE_MAX,
  type FollowUpInput,
  type FollowUpView,
  type PaymentStudentRow,
} from "@samarqand/shared";
import { Avatar, Button, Chips, Field, Sheet } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "../../lib/api";
import { shortDate } from "../../lib/debt";
import { tashkentToday } from "../../lib/groups";
import { formatDate } from "../../lib/labels";

type Kind = FollowUpInput["kind"];
const FORMS: { value: Kind; label: string; note: string }[] = [
  { value: "CALL", label: "Qoʻngʻiroq qildim", note: "Nima dedi (ixtiyoriy)" },
  { value: "PROMISE", label: "Vaʼda berdi", note: "Izoh (ixtiyoriy)" },
  { value: "REASON", label: "Sababi", note: "Nega toʻlamagan" },
];

function Line({ f }: { f: FollowUpView }) {
  return (
    <li className="flex gap-2 text-sub">
      <span className="w-12 shrink-0 text-hint">{formatDate(f.createdAt).slice(0, 5)}</span>
      <span>
        {FOLLOW_UP_LABELS[f.kind]}
        {f.promisedAt && `: ${shortDate(f.promisedAt)}`}
        {f.note && ` · ${f.note}`}
        {f.by && ` (${f.by})`}
      </span>
    </li>
  );
}

function Calls({ s }: { s: PaymentStudentRow }) {
  const calls = [
    { phone: s.phone, label: "Oʻquvchiga qoʻngʻiroq" },
    { phone: s.parentPhone, label: "Ota-onasiga" },
  ].filter((c): c is { phone: string; label: string } => !!c.phone);
  return (
    <div className="flex flex-wrap gap-2">
      {calls.map((c) => (
        <a
          key={c.label}
          href={`tel:${c.phone}`}
          className="tap inline-flex min-h-10 items-center gap-2 rounded-ctl bg-soft px-3.5 text-sm font-semibold text-brand"
        >
          <Phone size={17} aria-hidden="true" /> {c.label}
        </a>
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
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) save.mutate();
  };
  return (
    <form className="space-y-3" data-testid="follow-up-form" onSubmit={submit}>
      <div>
        <p className="mb-1.5 text-sub font-semibold">Nima boʻldi?</p>
        <Chips inBlock label="Nima qilindi" options={FORMS} value={kind} onChange={setKind} />
      </div>
      {kind === "PROMISE" && (
        <Field
          label="Qaysi kuni toʻlaydi"
          type="date"
          min={tashkentToday()}
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      )}
      <Field
        label="Izoh"
        value={note}
        maxLength={FOLLOW_UP_NOTE_MAX}
        onChange={(e) => setNote(e.target.value)}
        placeholder={FORMS.find((x) => x.value === kind)?.note}
      />
      {save.error && <p className="text-sub text-danger">{save.error.message}</p>}
      <Button type="submit" wide disabled={!ready || save.isPending}>
        Saqlash
      </Button>
    </form>
  );
}

/** R-08 (panel-10): qarzdor bilan ishlash (T-361, BR-B10): qo'ng'iroq, oldingi yozuvlar va yangi yozuv */
export function DebtorSheet({
  student,
  onClose,
  onArchive,
}: {
  student: PaymentStudentRow | null;
  onClose: () => void;
  /** T-406: faqat ustozda */
  onArchive?: () => void;
}) {
  if (!student) return null;
  return (
    <Sheet open onClose={onClose} title="Qarzdor bilan ishlash" testId="debtor">
      <div className="flex items-center gap-3">
        <Avatar id={student.id} name={student.name} />
        <div className="min-w-0">
          <p className="break-words font-[650]">{student.name}</p>
          <p className="text-sub text-hint">
            {[student.groupName ?? "Guruhsiz", !student.reachable && "botda yoʻq"].filter(Boolean).join(". ")}
          </p>
        </div>
      </div>
      <Calls s={student} />
      {student.followUps.length > 0 && (
        <ul className="space-y-1">
          {student.followUps.map((f) => (
            <Line key={f.id} f={f} />
          ))}
        </ul>
      )}
      <FollowUpForm s={student} onDone={onClose} />
      {onArchive && (
        <Button variant="secondary" wide icon={<Archive size={18} />} onClick={onArchive}>
          Endi oʻqimaydi: arxivlash
        </Button>
      )}
    </Sheet>
  );
}
