import type { LucideIcon } from "lucide-react";

const TONES = {
  brand: "bg-brand/10 text-brand",
  muted: "bg-hint/10 text-hint",
  success: "bg-success/10 text-success",
  danger: "bg-danger/10 text-danger",
  accent: "bg-accent/10 text-accent",
} as const;

/** Qator boshidagi belgi (T-344): hamma ro'yxatlarda bir xil o'lcham va shakl */
export function RowIcon({ Icon, tone = "brand" }: { Icon: LucideIcon; tone?: keyof typeof TONES }) {
  return (
    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
      <Icon size={22} aria-hidden />
    </span>
  );
}
