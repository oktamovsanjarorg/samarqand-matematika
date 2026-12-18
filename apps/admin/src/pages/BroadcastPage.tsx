import {
  BROADCAST_AUDIENCES,
  RECALL_HOURS,
  UNLINKED_REMINDER_TEXT,
  type BroadcastAudience,
  type BroadcastResult,
} from "@samarqand/shared";
import { Block, Button, Chips, MultiChips, parseList } from "@samarqand/ui";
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
import { Bleed, PageHead } from "../components/today/LinkRow";
import { api } from "../lib/api";
import { activeGroups, useGroups } from "../lib/groups";

/** Chiplardagi qisqa nom (panel-21) */
const AUDIENCE_CHIPS: Record<BroadcastAudience, string> = {
  students: "Oʻquvchilar",
  parents: "Ota-onalar",
  all: "Ikkalasi",
  unlinked: "Ota-onasi ulanmaganlar",
};

interface Target {
  audience: BroadcastAudience;
  /** Tanlangan guruhlar; bo'sh = hamma guruh */
  groupIds: string[];
}

/** Qabul qiluvchilar soni: matnga bog'liq emas, shuning uchun soxta matn bilan dryRun */
function useRecipients(t: Target) {
  return useQuery({
    queryKey: ["broadcast-count", t.audience, t.groupIds],
    queryFn: () =>
      api.post<BroadcastResult>("/admin/broadcast", {
        text: ".",
        audience: t.audience,
        groupId: t.groupIds[0] ?? null,
        groupIds: t.groupIds,
        dryRun: true,
      }),
  });
}

const AUDIENCES = BROADCAST_AUDIENCES.map((value) => ({ value, label: AUDIENCE_CHIPS[value] }));

function TargetPicker({ value, onChange }: { value: Target; onChange: (t: Target) => void }) {
  const groups = useGroups();
  return (
    <Block title="Kimga">
      <div className="flex flex-col gap-2.5">
        <Chips
          inBlock
          label="Kimga"
          options={AUDIENCES}
          value={value.audience}
          onChange={(audience) => onChange({ ...value, audience })}
        />
        <MultiChips
          inBlock
          label="Guruh"
          allLabel="Hamma guruh"
          options={activeGroups(groups.data).map((g) => ({
            value: g.id,
            label: g.name,
            count: g.studentCount,
          }))}
          value={value.groupIds}
          onChange={(groupIds) => onChange({ ...value, groupIds })}
        />
      </div>
    </Block>
  );
}

/** Ikki bosqich: "N kishiga yuborish" → tasdiq → "Ha, yuborish" */
function SendControls(p: { n: number; ready: boolean; busy: boolean; onSend: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming)
    return (
      <Button
        className="min-w-0 flex-1"
        onClick={() => setConfirming(true)}
        disabled={!p.ready || p.n === 0}
        icon={<Send size={16} aria-hidden="true" />}
      >
        {p.n > 0 ? `${p.n} kishiga yuborish` : "Yuborish"}
      </Button>
    );
  return (
    <div className="flex w-full flex-wrap items-center gap-2 rounded-ctl bg-accent/10 p-3">
      <p className="w-full text-sm font-semibold">
        {p.n} kishiga yuboriladi. {RECALL_HOURS} soat ichida qaytarib olsa boʻladi.
      </p>
      <Button onClick={p.onSend} disabled={p.busy} icon={<Send size={16} aria-hidden="true" />}>
        Ha, yuborish
      </Button>
      <Button variant="secondary" onClick={() => setConfirming(false)}>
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
        groupId: target.groupIds[0] ?? null,
        groupIds: target.groupIds,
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
    target: { audience: unlinked ? "unlinked" : "all", groupIds: parseList(params.get("group")) },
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
          body={{
            ...d,
            audience: target.audience,
            groupId: target.groupIds[0] ?? null,
            groupIds: target.groupIds,
          }}
          ready={ready && n > 0}
          onDone={onDone}
        />
      </div>
      <TestSend d={d} ready={ready} />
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
  const offBot = count.data?.offBot ?? 0;
  const n = (count.data?.recipients ?? 0) - offBot;
  return (
    <Bleed className="lg:max-w-2xl">
      <PageHead title="Eʼlon yuborish" />
      <TargetPicker value={target} onChange={setTarget} />
      <Block>
        <div className="flex flex-col gap-3">
          <Editor d={draft} onChange={setDraft} />
          <AppButtonToggle on={draft.appButton} onChange={(appButton) => setDraft({ ...draft, appButton })} />
        </div>
      </Block>
      <Preview d={draft} />
      <Block>
        <div className="flex flex-col gap-3">
          <p className="text-sub text-hint" data-testid="broadcast-count">
            {count.isPending ? "Hisoblanmoqda…" : `${n} kishiga boradi`}: faqat faol guruhdagi oʻquvchilar va
            ularning tasdiqlangan ota-onalari
            {offBot > 0 && `. Yana ${offBot} kishi botga ulanmagan, ularga bormaydi`}
          </p>
          <Actions
            d={draft}
            target={target}
            n={n}
            onDone={() => setDraft((d) => ({ ...d, text: "", photo: null }))}
          />
        </div>
      </Block>
      <ScheduledList />
      <BroadcastHistory
        onReuse={(r) => {
          setDraft((d) => ({ ...d, text: r.text, photo: r.photo }));
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </Bleed>
  );
}
