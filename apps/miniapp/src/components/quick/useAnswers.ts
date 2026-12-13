import { useCallback, useEffect, useRef, useState } from "react";
import { answerQueue, type SaveState } from "../../lib/answer-queue";
import { put } from "../../lib/api";
import { RETRY_DELAY } from "../../lib/attempt";

export type { SaveState };

/** Javoblar: darhol ekranda, serverga navbat bilan; matnli javob yozib bo'lingach (600 ms) */
export function useAnswers(attemptId: string, initial: Record<string, string>, onClosed: () => void) {
  const [answers, setAnswers] = useState(initial);
  const [state, setState] = useState<SaveState>("saved");
  const typing = useRef(new Map<number, { timer: ReturnType<typeof setTimeout>; value: string }>());
  const [queue] = useState(() =>
    answerQueue(
      (q, value) => put(`/quick-attempts/${attemptId}/answers/${q}`, { value: value || null }),
      (s) => setState(s === "saved" && typing.current.size ? "saving" : s),
      onClosed,
    ),
  );

  const set = useCallback(
    (q: number, value: string, delay = 0) => {
      setAnswers((a) => ({ ...a, [String(q)]: value }));
      clearTimeout(typing.current.get(q)?.timer);
      typing.current.delete(q);
      if (!delay) return queue.push(q, value);
      const timer = setTimeout(() => {
        typing.current.delete(q);
        queue.push(q, value);
      }, delay);
      typing.current.set(q, { timer, value });
      setState("saving");
    },
    [queue],
  );

  /** Topshirishdan oldin yozilayotgan va yetmagan javoblar yuboriladi */
  const flush = useCallback(async () => {
    typing.current.forEach(({ timer, value }, q) => {
      clearTimeout(timer);
      queue.push(q, value);
    });
    typing.current.clear();
    await queue.flush();
  }, [queue]);

  // T-150: yetmagan javob internet qaytganda yoki har 5 soniyada qayta yuboriladi
  useEffect(() => {
    if (state !== "error") return;
    const retry = () => void queue.flush().catch(() => undefined);
    const id = setInterval(retry, RETRY_DELAY);
    window.addEventListener("online", retry);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", retry);
    };
  }, [state, queue]);

  return { answers, set, state, flush };
}
