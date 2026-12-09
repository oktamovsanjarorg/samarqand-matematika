import { Flame } from "lucide-react";
import { useProgress } from "../../lib/me";
import { uzToday } from "../../lib/time";

/** Asosiy sahifa boshi (T-344): ixcham salom, sana va seriya belgisi (bo'lsa) */
export function Greeting({ name }: { name?: string }) {
  const streak = useProgress().data?.streak;
  return (
    <header className="flex items-center gap-3" data-testid="hero">
      <img
        src="/logo.jpg"
        alt=""
        className="h-11 w-11 shrink-0 rounded-xl border border-hint/15 bg-white p-0.5"
      />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-hint">{uzToday(new Date())}</p>
        <h1 className="truncate text-lg font-extrabold">Assalomu alaykum{name ? `, ${name}` : ""}!</h1>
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
    </header>
  );
}
