import { Button } from "@samarqand/ui";
import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { isAnswered } from "../../lib/answers";
import { useAwayTracker } from "../../lib/away";
import { useAnswers, type Answerable } from "../../lib/attempt";
import { Foot } from "../Foot";
import { MathText } from "../MathText";
import { Screen } from "../Screen";
import { AnswerInput } from "./AnswerInput";
import { QuestionGrid } from "./QuestionGrid";
import { SubmitSheet } from "./SubmitSheet";
import { TopBar } from "./TopBar";

function Nav(p: { first: boolean; last: boolean; onPrev: () => void; onNext: () => void }) {
  return (
    <div className="flex gap-2">
      <Button variant="secondary" disabled={p.first} onClick={p.onPrev}>
        Oldingi
      </Button>
      <Button className="flex-1" onClick={p.onNext}>
        {p.last ? "Yakunlash" : "Keyingi"}
      </Button>
    </div>
  );
}

export interface RunnerProps {
  attempt: Answerable;
  /** Javob saqlash yo'li: "/attempts" yoki "/weekly-attempts" */
  base: string;
  kicker: string;
  title: string;
  /** Tepadagi qatorda qolgan vaqt (mock) */
  timer?: ReactNode;
  /** Savol ustidagi izoh (haftalik testda yopilish vaqti) */
  note?: ReactNode;
  /** Savol ostidagi qo'shimcha (haftalik testda yechim rasmi) */
  extra?: (questionId: string, flush: () => Promise<void>) => ReactNode;
  /** Topshirishdan oldin qo'shimcha ogohlantirish */
  warning?: string;
  /** T-193: ilovadan chiqish ustozga signal bo'ladi (haftalik va mock; mavzu testida yo'q) */
  trackAway?: boolean;
  /** Topshirish: flush() dan keyin serverga yuboradi va keyingi ekranga o'tadi */
  onSubmit: (flush: () => Promise<void>) => Promise<void>;
}

/** Joriy savol, javoblar va topshirish holati */
function useRunner(p: RunnerProps) {
  const [index, setIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const answers = useAnswers(p.attempt, p.base);
  useAwayTracker(p.trackAway ? `${p.base}/${p.attempt.id}/away` : null);
  const submit = useMutation({ mutationFn: () => p.onSubmit(answers.flush) });
  const answered = p.attempt.questions.map((x) => isAnswered(x.question, answers.values[x.question.id]));
  // Boshqa savolga o'tishda yozilayotgan javob darhol saqlanadi
  const go = (i: number) => {
    void answers.flush().catch(() => undefined);
    setIndex(i);
    setConfirming(false);
  };
  return { index, confirming, setConfirming, answers, submit, answered, go };
}

/** Savollarni birma-bir yechish: mavzu testi, haftalik test va mock uchun umumiy */
export function Runner(p: RunnerProps) {
  const r = useRunner(p);
  const items = p.attempt.questions;
  const current = items[r.index]?.question;
  if (!current) return null;
  const last = r.index === items.length - 1;
  const blank = r.answered.flatMap((done, i) => (done ? [] : [i + 1]));
  return (
    <Screen>
      <TopBar
        timer={p.timer}
        state={r.answers.state}
        filled={items.length - blank.length}
        total={items.length}
      />
      <h1 className="sr-only">{p.title}</h1>
      {p.note}
      <section className="space-y-3.5 bg-section px-4 py-3.5 md:rounded-block" data-testid="question">
        <p className="text-sub text-hint">
          {p.kicker} · {r.index + 1}/{items.length}
        </p>
        <MathText text={current.text} className="text-[18px] leading-relaxed" />
        <AnswerInput
          question={current}
          value={r.answers.values[current.id]}
          onChange={(v, now) => r.answers.set(current.id, v, now)}
        />
        {p.extra?.(current.id, r.answers.flush)}
      </section>
      {r.answers.state === "error" && (
        <p className="px-4 text-sub text-danger" role="alert">
          Javob saqlanmadi. Internet qaytishi bilan oʻzi qayta yuboriladi.
        </p>
      )}
      <QuestionGrid answered={r.answered} current={r.index} onJump={r.go} />
      <Foot>
        <Nav
          first={r.index === 0}
          last={last}
          onPrev={() => r.go(r.index - 1)}
          onNext={() => (last ? r.setConfirming(true) : r.go(r.index + 1))}
        />
      </Foot>
      {r.confirming && (
        <SubmitSheet
          blank={blank}
          warning={p.warning}
          busy={r.submit.isPending}
          error={r.submit.error?.message}
          onSubmit={() => r.submit.mutate()}
          onCancel={() => r.setConfirming(false)}
          onJump={(q) => r.go(q - 1)}
        />
      )}
    </Screen>
  );
}
