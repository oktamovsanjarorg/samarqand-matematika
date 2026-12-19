import { BROADCAST_AUDIENCE_LABELS, type ScheduledBroadcastRow } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, X } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { ProtectedImage } from "../ProtectedImage";
import { Button } from "../ui";
import { RichText } from "./Preview";

export const SCHEDULED_KEY = ["broadcast-scheduled"];

/** datetime-local qiymati: ertaga 08:00 (brauzer vaqti, ustozda Toshkent) */
function tomorrowMorning(): string {
  const d = new Date(Date.now() + 86_400_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T08:00`;
}

export interface ScheduleBody {
  text: string;
  audience: string;
  groupId: string | null;
  groupIds: string[];
  appButton: boolean;
  photo: string | null;
}

/** T-289: e'lonni keyinroq yuborish: vaqt tanlanadi, vaqti kelganda bot o'zi yuboradi */
export function ScheduleControls({
  body,
  ready,
  onDone,
}: {
  body: ScheduleBody;
  ready: boolean;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState(tomorrowMorning);
  const plan = useMutation({
    mutationFn: () =>
      api.post<ScheduledBroadcastRow>("/admin/broadcast/scheduled", {
        ...body,
        sendAt: new Date(when).toISOString(),
      }),
    onSuccess: () => {
      setOpen(false);
      onDone();
      void qc.invalidateQueries({ queryKey: SCHEDULED_KEY });
    },
  });
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!ready}
        aria-label="Vaqtini belgilash"
        title="Vaqtini belgilash"
        className="tap grid min-h-btn w-14 shrink-0 place-items-center rounded-ctl bg-soft text-brand disabled:opacity-40"
      >
        <CalendarClock size={20} aria-hidden="true" />
      </button>
    );
  return (
    <div className="flex w-full flex-wrap items-end gap-2 rounded-xl bg-brand/5 p-3">
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Qachon yuborilsin</span>
        <input
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          className="min-h-11 rounded-xl border border-hint/25 bg-section px-3"
        />
      </label>
      <Button onClick={() => plan.mutate()} busy={plan.isPending} disabled={!when}>
        Rejalashtirish
      </Button>
      <Button variant="ghost" onClick={() => setOpen(false)}>
        Bekor qilish
      </Button>
      {plan.error && <p className="w-full text-sm text-danger">{plan.error.message}</p>}
    </div>
  );
}

/** Yuborilishini kutayotgan e'lonlar; bekor qilish mumkin */
export function ScheduledList() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: SCHEDULED_KEY,
    queryFn: () => api.get<ScheduledBroadcastRow[]>("/admin/broadcast/scheduled"),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => api.del(`/admin/broadcast/scheduled/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: SCHEDULED_KEY }),
  });
  if (!q.data?.length) return null;
  return (
    <section
      className="space-y-2 bg-section px-4 py-3.5 md:rounded-block"
      aria-label="Rejalashtirilgan eʼlonlar"
    >
      <h2 className="text-block">Rejalashtirilgan</h2>
      <ul className="divide-y divide-line text-sm">
        {q.data.map((r) => (
          <li key={r.id} className="flex items-start gap-2 py-2" data-testid="scheduled-row">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-semibold text-brand">
                {formatDate(r.sendAt)} · {BROADCAST_AUDIENCE_LABELS[r.audience]}
                {r.groupName ? ` · ${r.groupName}` : ""}
              </p>
              {r.photo && <ProtectedImage path={`/admin/broadcast/photo/${r.photo}`} alt="Eʼlon rasmi" />}
              <RichText text={r.text} name="{ism}" />
            </div>
            <button
              type="button"
              onClick={() => cancel.mutate(r.id)}
              disabled={cancel.isPending}
              aria-label="Rejalashtirilgan eʼlonni bekor qilish"
              className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-hint hover:bg-hint/10"
            >
              <X size={18} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
