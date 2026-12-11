import {
  BROADCAST_AUDIENCE_LABELS,
  BROADCAST_AUDIENCES,
  RECALL_HOURS,
  UNLINKED_REMINDER_TEXT,
  type BroadcastAudience,
  type BroadcastResult,
} from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BroadcastHistory, HISTORY_KEY } from "../components/broadcast/BroadcastHistory";
import type { Draft } from "../components/broadcast/draft";
import { Editor, maxOf } from "../components/broadcast/Editor";
import { Preview } from "../components/broadcast/Preview";
import { TestSend } from "../components/broadcast/TestSend";
import { ScheduleControls, ScheduledList } from "../components/broadcast/Schedule";
import { Button, PageTitle } from "../components/ui";
import { api } from "../lib/api";
import { activeGroups, useGroups } from "../lib/groups";

const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";

interface Target {
  audience: BroadcastAudience;
  groupId: string;
}

/** Qabul qiluvchilar soni: matnga bog'liq emas, shuning uchun soxta matn bilan dryRun */
function useRecipients(t: Target) {
  return useQuery({
    queryKey: ["broadcast-count", t.audience, t.groupId],
    queryFn: () =>
      api.post<BroadcastResult>("/admin/broadcast", {
        text: ".",
        audience: t.audience,
        groupId: t.groupId || null,
        dryRun: true,
      }),
  });
}

function TargetPicker({ value, onChange }: { value: Target; onChange: (t: Target) => void }) {
  const groups = useGroups();
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <select
        value={value.audience}
        onChange={(e) => onChange({ ...value, audience: e.target.value as BroadcastAudience })}
        aria-label="Kimga"
        className={field}
      >
        {BROADCAST_AUDIENCES.map((a) => (
          <option key={a} value={a}>
            {BROADCAST_AUDIENCE_LABELS[a]}
          </option>
        ))}
      </select>
      <select
        value={value.groupId}
        onChange={(e) => onChange({ ...value, groupId: e.target.value })}
        aria-label="Guruh"
        className={field}
      >
        <option value="">Barcha guruhlar</option>
        {activeGroups(groups.data).map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Ikki bosqich: "Yuborish" → "N kishiga yuboriladi" → "Ha, yuborish" */
function SendControls(p: { n: number; ready: boolean; busy: boolean; onSend: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming)
    return (
      <Button onClick={() => setConfirming(true)} disabled={!p.ready || p.n === 0}>
        <Send size={16} /> Yuborish
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-accent/10 p-3">
      <p className="w-full text-sm font-semibold">
        {p.n} kishiga yuboriladi. {RECALL_HOURS} soat ichida qaytarib olsa boʻladi.
      </p>
      <Button onClick={p.onSend} busy={p.busy}>
        <Send size={16} /> Ha, yuborish
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Bekor qilish
      </Button>
    </div>
  );
}

/** Yuborish; muvaffaqiyatdan keyin matn tozalanadi va tarix yangilanadi (T-117) */
function useSend(draft: Draft, target: Target, onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post<BroadcastResult>("/admin/broadcast", {
        ...draft,
        audience: target.audience,
        groupId: target.groupId || null,
        dryRun: false,
      }),
    onSuccess: () => {
      onDone();
      void qc.invalidateQueries({ queryKey: HISTORY_KEY });
    },
  });
}

/** Ustozdan eʼlon (T-116): qabul qilingan o'quvchilar va tasdiqlangan ota-onalarga bot xabari */
/**
 * Boshlang'ich holat manzildan. T-119: guruh sahifasidan kelinsa shu guruh tanlangan.
 * T-137: bosh sahifadan ?audience=unlinked bilan kelinsa tayyor eslatma matni qo'yiladi
 */
function useInitial(): { text: string; target: Target } {
  const [params] = useSearchParams();
  const unlinked = params.get("audience") === "unlinked";
  return {
    text: unlinked ? UNLINKED_REMINDER_TEXT : "",
    target: { audience: unlinked ? "unlinked" : "all", groupId: params.get("group") ?? "" },
  };
}

function AppButtonToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 accent-brand"
      />
      Xabar ostida “Ilovani ochish” tugmasi
    </label>
  );
}

/** Yuborish, sinov va rejalashtirish tugmalari, natija bilan */
function Actions({ d, target, n, onDone }: { d: Draft; target: Target; n: number; onDone: () => void }) {
  const send = useSend(d, target, onDone);
  const ready = !!d.text.trim() && d.text.length <= maxOf(d);
  return (
    <>
      <div className="flex flex-wrap items-start gap-2">
        <SendControls
          key={send.data ? send.submittedAt : 0}
          n={n}
          ready={ready}
          busy={send.isPending}
          onSend={() => send.mutate()}
        />
        <ScheduleControls
          body={{ ...d, audience: target.audience, groupId: target.groupId || null }}
          ready={ready && n > 0}
          onDone={onDone}
        />
        <TestSend d={d} ready={ready} />
      </div>
      {send.error && <p className="text-sm text-danger">{send.error.message}</p>}
      {send.data && (
        <p className="text-sm text-success" data-testid="broadcast-done">
          Yuborildi: {send.data.sent}/{send.data.recipients}. Botni bloklaganlarga xabar yetmaydi.
        </p>
      )}
    </>
  );
}

export function BroadcastPage() {
  const initial = useInitial();
  const [draft, setDraft] = useState<Draft>({ text: initial.text, photo: null, appButton: true });
  const [target, setTarget] = useState<Target>(initial.target);
  const count = useRecipients(target);
  const n = count.data?.recipients ?? 0;
  return (
    <div className="max-w-2xl space-y-4">
      <PageTitle title="Eʼlon yuborish" />
      <section className="card space-y-3">
        <Editor d={draft} onChange={setDraft} />
        <TargetPicker value={target} onChange={setTarget} />
        <AppButtonToggle on={draft.appButton} onChange={(appButton) => setDraft({ ...draft, appButton })} />
        <Preview d={draft} />
        <p className="text-sm text-hint" data-testid="broadcast-count">
          {count.isPending ? "Hisoblanmoqda…" : `${n} kishiga boradi`}: faqat qabul qilingan oʻquvchilar va
          tasdiqlangan ota-onalar
        </p>
        <Actions
          d={draft}
          target={target}
          n={n}
          onDone={() => setDraft((d) => ({ ...d, text: "", photo: null }))}
        />
      </section>
      <ScheduledList />
      <BroadcastHistory
        onReuse={(r) => {
          setDraft((d) => ({ ...d, text: r.text, photo: r.photo }));
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}
