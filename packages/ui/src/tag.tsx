import type { ReactNode } from "react";
import { cx } from "./cx";

const TONES = {
  neutral: "bg-soft text-hint",
  ok: "bg-success/10 text-success",
  bad: "bg-danger/10 text-danger",
  warn: "bg-accent/10 text-accent",
} as const;

/** Belgi: faqat e'tibor kerak bo'lsa. Hammasi joyida bo'lsa belgi qo'yilmaydi */
export function Tag({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-cap",
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}
