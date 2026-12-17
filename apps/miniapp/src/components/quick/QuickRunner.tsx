import type { QuickAttemptView } from "@samarqand/shared";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { post } from "../../lib/api";
import { questionsOf } from "../../lib/quick";
import { Countdown } from "../mock/Countdown";
import { AnswerSheet } from "./AnswerSheet";
import { BankSheet } from "./BankSheet";
import { PagesViewer } from "./PagesViewer";
import { QuickEntry } from "./QuickEntry";
import { useAnswers, type SaveState } from "./useAnswers";

type Mode = "file" | "sheet" | "fast";
const MODES: { id: Mode; label: string }[] = [
  { id: "file", label: "Savollar" },
  { id: "sheet", label: "Javoblar" },
  { id: "fast", label: "Tez kiritish" },
];
const SAVE: Record<SaveState, string> = {
  saved: "● saqlandi",
  saving: "◐ saqlanmoqda",
  error: "○ internet yoʻq, qayta urinadi",
};

function Submit(p: { blank: number; busy: boolean; onSubmit: () => void }) {
  const [sure, setSure] = useState(false);
  if (sure && p.blank)
    return (
      <div className="space-y-2" role="alert">
        <p className="text-sm font-semibold">{p.blank} ta savol boʻsh qoldi. Baribir topshirasizmi?</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSure(false)}
            className="tap h-12 flex-1 rounded-xl border border-hint/25 font-semibold"
          >
            Orqaga
          </button>
          <button
            type="button"
            onClick={p.onSubmit}
            disabled={p.busy}
            className="tap h-12 flex-1 rounded-xl bg-brand font-semibold text-white"
          >
            Topshiraman
          </button>
        </div>
      </div>
    );
  return (
    <button
      type="button"
      onClick={() => (p.blank ? setSure(true) : p.onSubmit())}
      disabled={p.busy}
      className="tap h-12 w-full rounded-xl bg-brand font-semibold text-white disabled:opacity-60"
    >
      {p.busy ? "Yuborilmoqda…" : "Topshirish"}
    </button>
  );
}

/** Yechish ekrani: fayl, javob varaqasi, tez kiritish; vaqt va saqlanish holati tepada (T-338) */
export function QuickRunner(props: { v: QuickAttemptView; skew: number; onDone: () => void }) {
  const { v, skew, onDone } = props;
  const [mode, setMode] = useState<Mode>(v.pageCount || v.bank.length ? "file" : "sheet");
  const a = useAnswers(v.id, v.answers, onDone);
  const total = questionsOf(v.sections).length;
  const filled = Object.values(a.answers).filter(Boolean).length;
  const submit = useMutation({
    mutationFn: async () => {
      await a.flush();
      return post(`/quick-attempts/${v.id}/submit`);
    },
    onSuccess: onDone,
  });
  return (
    <div className="space-y-3 pb-4">
      <header className="sticky top-0 z-10 -mx-4 space-y-2 bg-bg/95 px-4 py-2 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <h1 className="min-w-0 truncate font-bold">{v.title}</h1>
          <span className="shrink-0 text-sm font-semibold tabular-nums" data-testid="filled">
            {filled}/{total}
          </span>
        </div>
        {v.deadlineAt && <Countdown deadline={v.deadlineAt} skew={skew} onExpire={() => submit.mutate()} />}
        <div className="flex gap-1 rounded-xl bg-hint/10 p-1" role="tablist">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`min-h-10 flex-1 rounded-lg text-sm font-bold ${mode === m.id ? "bg-section shadow-sm" : "text-hint"}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p
          className={`text-xs ${a.state === "error" ? "text-danger" : "text-hint"}`}
          data-testid="save-state"
        >
          {SAVE[a.state]}
        </p>
      </header>
      {mode === "file" &&
        (v.bank.length ? (
          <BankSheet bank={v.bank} sections={v.sections} answers={a.answers} set={a.set} />
        ) : (
          <PagesViewer testId={v.testId} count={v.pageCount} />
        ))}
      {mode === "sheet" && <AnswerSheet sections={v.sections} answers={a.answers} set={a.set} />}
      {mode === "fast" && <QuickEntry sections={v.sections} answers={a.answers} set={a.set} />}
      <Submit blank={total - filled} busy={submit.isPending} onSubmit={() => submit.mutate()} />
      {submit.error && <p className="text-sm text-danger">{submit.error.message}</p>}
    </div>
  );
}
