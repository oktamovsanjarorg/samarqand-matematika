import type { StudentQuickRow } from "@samarqand/shared";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { formatStamp } from "../../lib/time";

function status(t: StudentQuickRow): { text: string; tone: string } {
  if (t.attempt?.submitted)
    return {
      text:
        t.attempt.score !== null
          ? `Topshirildi · ${String(t.attempt.score).replace(".", ",")} ball`
          : "Topshirildi",
      tone: "text-success",
    };
  if (t.attempt) return { text: "Davom ettirish", tone: "text-brand" };
  if (t.window === "upcoming" && t.opensAt)
    return { text: `Ochiladi: ${formatStamp(t.opensAt)}`, tone: "text-hint" };
  if (t.window === "closed") return { text: "Yopilgan", tone: "text-hint" };
  return { text: t.closesAt ? `Ochiq · ${formatStamp(t.closesAt)} gacha` : "Ochiq", tone: "text-brand" };
}

export function QuickRow({ t }: { t: StudentQuickRow }) {
  const s = status(t);
  return (
    <Link to={`/quick/${t.id}`} className="tap card flex items-center gap-3" data-testid="quick-row">
      <span className="min-w-0 flex-1">
        <span className="block break-words font-bold">{t.title}</span>
        <span className="block text-xs text-hint">
          {t.questionCount} ta savol{t.durationMin ? ` · ${t.durationMin} daqiqa` : ""}
        </span>
        <span className={`block text-sm font-semibold ${s.tone}`}>{s.text}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-hint" />
    </Link>
  );
}
