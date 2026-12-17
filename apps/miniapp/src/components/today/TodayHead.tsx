import { Flame } from "lucide-react";
import { useProgress } from "../../lib/me";
import { uzToday } from "../../lib/time";
import { LogoMark } from "../LogoMark";

/** "Bugun" boshi: salom, sana va seriya (bo'lsa) */
export function TodayHead({ name }: { name?: string }) {
  const streak = useProgress().data?.streak;
  return (
    <header className="flex items-center gap-2.5 px-4 pt-3.5 md:px-0" data-testid="hero">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-title">Salom{name ? `, ${name}` : ""}</h1>
        <p className="text-sub text-hint">{uzToday(new Date())}</p>
      </div>
      {!!streak?.current && (
        <span
          className="flex shrink-0 items-center gap-1 rounded-full bg-accent/10 px-2.5 py-1 text-sm font-bold text-accent"
          data-testid="streak-chip"
          aria-label={`${streak.current} kun ketma-ket`}
        >
          <Flame size={16} aria-hidden /> {streak.current}
        </span>
      )}
      <LogoMark className="w-11 shrink-0 text-brand" />
    </header>
  );
}
