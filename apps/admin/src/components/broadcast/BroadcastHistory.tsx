import {
  BROADCAST_AUDIENCE_LABELS,
  RECALL_HOURS,
  type BroadcastDeliveryRow,
  type BroadcastLogRow,
  type BroadcastRecallResult,
} from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { StudentLink } from "../BackNav";
import { ProtectedImage } from "../ProtectedImage";
import { Badge, Button } from "../ui";
import { RichText } from "./Preview";

export const HISTORY_KEY = ["broadcast-history"];

/** Kimga yetdi (T-363): yetmaganlar birinchi */
function Deliveries({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["broadcast-deliveries", id],
    queryFn: () => api.get<BroadcastDeliveryRow[]>(`/admin/broadcast/${id}/deliveries`),
  });
  if (q.isPending) return <div className="skeleton h-16" />;
  if (q.error) return <p className="text-sm text-danger">{q.error.message}</p>;
  if (!q.data.length) return <p className="text-xs text-hint">Bu eski eʼlon: kimga yetgani saqlanmagan</p>;
  return (
    <ul className="max-h-72 divide-y divide-hint/10 overflow-y-auto rounded-xl border border-hint/15 px-3">
      {q.data.map((d) => (
        <li key={d.userId} className="flex items-center gap-2 py-2">
          <span className="min-w-0 flex-1 truncate">
            {d.role === "STUDENT" ? <StudentLink id={d.userId}>{d.name}</StudentLink> : `${d.name} (ota-ona)`}
          </span>
          <Badge tone={d.ok ? "success" : "danger"}>{d.ok ? "yetdi" : "yetmadi"}</Badge>
        </li>
      ))}
    </ul>
  );
}

function Recall({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  const qc = useQueryClient();
  const recall = useMutation({
    mutationFn: () => api.post<BroadcastRecallResult>(`/admin/broadcast/${id}/recall`),
    onSuccess: () => qc.invalidateQueries({ queryKey: HISTORY_KEY }),
  });
  if (!asking)
    return (
      <Button variant="ghost" onClick={() => setAsking(true)}>
        Qaytarib olish
      </Button>
    );
  return (
    <div className="w-full space-y-2 rounded-xl border border-danger/40 bg-danger/5 p-3">
      <p>Eʼlon hammaning chatidan oʻchiriladi. Oʻqib ulgurganlar koʻrgan boʻlishi mumkin.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" onClick={() => recall.mutate()} busy={recall.isPending}>
          Ha, qaytarib olish
        </Button>
        <Button variant="ghost" onClick={() => setAsking(false)}>
          Yoʻq
        </Button>
      </div>
      {recall.error && <p className="text-danger">{recall.error.message}</p>}
    </div>
  );
}

function Row({ r, onReuse }: { r: BroadcastLogRow; onReuse: (r: BroadcastLogRow) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="space-y-1 py-3" data-testid="broadcast-row">
      <p className="text-xs text-hint">
        {formatDate(r.at)} · {BROADCAST_AUDIENCE_LABELS[r.audience]}
        {r.groupName ? ` · ${r.groupName}` : ""} · {r.sent}/{r.recipients} yetdi
      </p>
      {r.recalledAt && <Badge tone="danger">Qaytarib olingan: {formatDate(r.recalledAt)}</Badge>}
      {r.photo && <ProtectedImage path={`/admin/broadcast/photo/${r.photo}`} alt="Eʼlon rasmi" />}
      <RichText text={r.text} name="{ism}" />
      <div className="flex flex-wrap">
        <Button variant="ghost" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          Kimga yetdi
        </Button>
        <Button variant="ghost" onClick={() => onReuse(r)}>
          Qayta ishlatish
        </Button>
        {r.canRecall && <Recall id={r.id} />}
      </div>
      {open && <Deliveries id={r.id} />}
    </li>
  );
}

/** Oxirgi e'lonlar (T-117, T-363): matni, kimga yetgani, qayta ishlatish va qaytarib olish */
export function BroadcastHistory({ onReuse }: { onReuse: (r: BroadcastLogRow) => void }) {
  const q = useQuery({
    queryKey: HISTORY_KEY,
    queryFn: () => api.get<BroadcastLogRow[]>("/admin/broadcast"),
  });
  if (q.isPending) return <div className="skeleton h-20" />;
  if (q.error) return <p className="text-sm text-danger">{q.error.message}</p>;
  if (!q.data.length) return null;
  return (
    <section className="space-y-1 bg-section px-4 py-3.5 md:rounded-block" aria-label="Yuborilgan eʼlonlar">
      <h2 className="text-block">Yuborilgan eʼlonlar</h2>
      <p className="text-xs text-hint">{RECALL_HOURS} soat ichida qaytarib olsa boʻladi</p>
      <ul className="divide-y divide-line text-sm">
        {q.data.map((r) => (
          <Row key={r.id} r={r} onReuse={onReuse} />
        ))}
      </ul>
    </section>
  );
}
