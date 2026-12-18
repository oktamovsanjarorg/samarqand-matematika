import { Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { clock } from "../../lib/time";

type Props = { deadline: string; onExpire: () => void; skew?: number };

/** Qolgan vaqt (server muddati bo'yicha; skew: server va telefon soati farqi, ms). Tugaganda onExpire */
export function Countdown({ deadline, onExpire, skew = 0 }: Props) {
  const end = new Date(deadline).getTime() - skew;
  const [now, setNow] = useState(() => Date.now());
  const left = end - now;
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const expired = left <= 0;
  const expire = useRef(onExpire);
  expire.current = onExpire;
  useEffect(() => {
    if (expired) expire.current();
  }, [expired]);
  const low = left < 5 * 60_000;
  return (
    <p
      className={`flex items-center gap-1.5 text-[18px] font-bold tabular-nums ${low ? "text-danger" : ""}`}
      data-testid="countdown"
      role="timer"
      title="Vaqt tugasa javoblar oʻzi topshiriladi"
    >
      <Timer size={20} className="shrink-0" aria-hidden />
      <span className="sr-only">Qolgan vaqt: </span>
      {clock(left)}
    </p>
  );
}
