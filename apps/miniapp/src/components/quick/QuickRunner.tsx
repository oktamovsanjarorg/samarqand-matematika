import type { QuickAttemptView } from "@samarqand/shared";
import { Button } from "@samarqand/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { post } from "../../lib/api";
import { useDraftPhotos } from "../../lib/draft-photos";
import { getAttempt, questionsOf } from "../../lib/quick";
import { Foot } from "../Foot";
import { Countdown } from "../mock/Countdown";
import { Screen } from "../Screen";
import { SubmitSheet } from "../test/SubmitSheet";
import { TopBar } from "../test/TopBar";
import { AnswerSheet } from "./AnswerSheet";
import { BankSheet } from "./BankSheet";
import { DraftPhotos } from "./DraftPhotos";
import { PagesViewer } from "./PagesViewer";
import { useAnswers } from "./useAnswers";

/** Javob varaqasidagi savolga siljish */
const jumpTo = (q: number) => document.getElementById(`q-${q}`)?.scrollIntoView({ block: "center" });

/** Ustoz vaqtni uzaytirgan: serverdagi muddat ekrandagidan boshqa va hali tugamagan */
const extended = (now: QuickAttemptView, shown: string | null) =>
  !now.submitted &&
  now.deadlineAt !== shown &&
  (!now.deadlineAt || Date.parse(now.deadlineAt) > Date.parse(now.serverNow));

function useQuickRun(v: QuickAttemptView, onDone: () => void) {
  const [confirming, setConfirming] = useState(false);
  const a = useAnswers(v.id, v.answers, onDone);
  const all = questionsOf(v.sections);
  const blank = all.filter(({ q }) => !a.answers[String(q)]).map(({ q }) => q);
  const submit = useMutation({
    mutationFn: async () => {
      await a.flush();
      return post(`/quick-attempts/${v.id}/submit`);
    },
    onSuccess: onDone,
  });
  /** T-415: topshirishdan oldin serverdagi muddat so'raladi, ustoz uzaytirgan bo'lsa test davom etadi */
  const expire = async () => {
    const now = await getAttempt(v.id).catch(() => null);
    if (now && extended(now, v.deadlineAt)) onDone();
    else submit.mutate();
  };
  const draft = useDraftPhotos(v.id, v.draftPhotos);
  return { a, total: all.length, blank, submit, expire, confirming, setConfirming, draft };
}

/** Yechish ekrani (ilova-05): fayl tepada, javob varaqasi pastda, bitta ekranda; vaqt va holat tepada (T-338) */
export function QuickRunner(props: { v: QuickAttemptView; skew: number; onDone: () => void }) {
  const { v, skew } = props;
  const r = useQuickRun(v, props.onDone);
  return (
    <Screen>
      <TopBar
        timer={
          v.deadlineAt ? (
            <Countdown deadline={v.deadlineAt} skew={skew} onExpire={() => void r.expire()} />
          ) : undefined
        }
        state={r.a.state}
        filled={r.total - r.blank.length}
        total={r.total}
      />
      <h1 className="px-4 text-block">{v.title}</h1>
      {v.bank.length ? (
        <BankSheet bank={v.bank} sections={v.sections} answers={r.a.answers} set={r.a.set} />
      ) : (
        <>
          <PagesViewer testId={v.testId} count={v.pageCount} />
          <AnswerSheet sections={v.sections} answers={r.a.answers} set={r.a.set} />
        </>
      )}
      <DraftPhotos draft={r.draft} required={v.draftRequired} />
      {r.submit.error && <p className="px-4 text-sub text-danger">{r.submit.error.message}</p>}
      <Foot>
        <Button wide disabled={r.submit.isPending} onClick={() => r.setConfirming(true)}>
          {r.blank.length ? `Topshirish, ${r.blank.length} ta savol boʻsh` : "Topshirish"}
        </Button>
      </Foot>
      {r.confirming && (
        <SubmitSheet
          blank={r.blank}
          busy={r.submit.isPending}
          blocked={v.draftRequired && r.draft.ids.length === 0}
          warning={
            v.draftRequired && r.draft.ids.length === 0
              ? "Qoralamangiz rasmini yuklang: bu testda majburiy."
              : undefined
          }
          hint={
            r.draft.ids.length === 0 && !v.draftRequired
              ? "Qoralamangizni yuklang: yechim yoʻlingiz tekshiriladi."
              : undefined
          }
          error={r.submit.error?.message}
          onSubmit={() => r.submit.mutate()}
          onCancel={() => r.setConfirming(false)}
          onJump={(q) => {
            r.setConfirming(false);
            requestAnimationFrame(() => jumpTo(q));
          }}
        />
      )}
    </Screen>
  );
}
