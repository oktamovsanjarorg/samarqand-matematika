import { useCallback, useRef, useState } from "react";
import { put } from "../../lib/api";

export type SaveState = "saved" | "saving" | "error";

/** Javoblar: darhol ekranda, serverga ketma-ket; matnli javob yozib bo'lingach (600 ms) */
export function useAnswers(attemptId: string, initial: Record<string, string>) {
  const [answers, setAnswers] = useState(initial);
  const [state, setState] = useState<SaveState>("saved");
  const pending = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const send = useCallback(
    async (q: number, value: string) => {
      pending.current++;
      setState("saving");
      try {
        await put(`/quick-attempts/${attemptId}/answers/${q}`, { value: value || null });
        pending.current--;
        if (!pending.current) setState("saved");
      } catch {
        pending.current--;
        setState("error");
      }
    },
    [attemptId],
  );

  const set = useCallback(
    (q: number, value: string, delay = 0) => {
      setAnswers((a) => ({ ...a, [String(q)]: value }));
      clearTimeout(timers.current.get(q));
      if (!delay) return void send(q, value);
      timers.current.set(
        q,
        setTimeout(() => void send(q, value), delay),
      );
      setState("saving");
    },
    [send],
  );

  /** Topshirishdan oldin kutilayotgan matnli javoblar darhol yuboriladi */
  const flush = useCallback(async () => {
    const waits: Promise<void>[] = [];
    timers.current.forEach((t, q) => {
      clearTimeout(t);
      waits.push(send(q, answers[String(q)] ?? ""));
    });
    timers.current.clear();
    await Promise.all(waits);
  }, [answers, send]);

  return { answers, set, state, flush };
}
