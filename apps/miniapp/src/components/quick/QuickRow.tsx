import type { StudentQuickRow } from "@samarqand/shared";
import { CheckCircle2, ChevronRight, ClipboardList, Clock, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { formatStamp } from "../../lib/time";
import { RowIcon } from "../RowIcon";

type Tone = "brand" | "muted" | "success";

function status(t: StudentQuickRow): { text: string; tone: Tone } {
  if (t.attempt?.submitted)
    return {
      text:
        t.attempt.score !== null
          ? `Topshirildi · ${String(t.attempt.score).replace(".", ",")} ball`
          : "Topshirildi",
      tone: "success",
    };
  if (t.attempt) return { text: "Davom ettirish", tone: "brand" };
  if (t.window === "upcoming" && t.opensAt)
    return { text: `Ochiladi: ${formatStamp(t.opensAt)}`, tone: "muted" };
  if (t.window === "closed") return { text: "Yopilgan", tone: "muted" };
  return { text: t.closesAt ? `Ochiq · ${formatStamp(t.closesAt)} gacha` : "Ochiq", tone: "brand" };
}

const ICON = { brand: ClipboardList, success: CheckCircle2, muted: Clock };
const TEXT = { brand: "text-brand", success: "text-success", muted: "text-hint" };

export function QuickRow({ t }: { t: StudentQuickRow }) {
  const s = status(t);
  const Icon = t.window === "closed" && !t.attempt ? Lock : ICON[s.tone];
  return (
    <Link to={`/quick/${t.id}`} className="tap card flex items-center gap-3" data-testid="quick-row">
      <RowIcon Icon={Icon} tone={s.tone} />
      <span className="min-w-0 flex-1">
        <span className="block break-words font-bold">{t.title}</span>
        <span className="block text-xs text-hint">
          {t.questionCount} ta savol{t.durationMin ? ` · ${t.durationMin} daqiqa` : ""}
        </span>
        <span className={`block text-sm font-semibold ${TEXT[s.tone]}`}>{s.text}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-hint" />
    </Link>
  );
}
