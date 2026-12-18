import { CloudOff, CloudUpload } from "lucide-react";
import type { ReactNode } from "react";
import type { SaveState } from "../../lib/answer-queue";

const SAVE = {
  saved: { text: "Saqlandi", tone: "text-hint", Icon: CloudUpload },
  saving: { text: "Saqlanmoqda", tone: "text-hint", Icon: CloudUpload },
  error: { text: "Internet yoʻq", tone: "text-danger", Icon: CloudOff },
} as const;

/** Yechish ekranining tepasi, doim ko'rinadi: qolgan vaqt, saqlanish holati va javob berilgan savollar */
export function TopBar(p: { timer?: ReactNode; state: SaveState; filled: number; total: number }) {
  const s = SAVE[p.state];
  return (
    <div className="sticky -top-4 z-10 flex min-h-12 items-center justify-between gap-3 border-b border-line bg-section px-4 py-2 md:rounded-b-block">
      {p.timer ?? <span />}
      <span className={`flex items-center gap-1.5 text-sub ${s.tone}`} data-testid="save-state">
        <s.Icon size={16} aria-hidden /> {s.text}
      </span>
      <span className="font-bold tabular-nums" data-testid="filled">
        {p.filled}/{p.total}
      </span>
    </div>
  );
}
