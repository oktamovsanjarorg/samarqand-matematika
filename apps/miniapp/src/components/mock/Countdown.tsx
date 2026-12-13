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
      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${low ? "bg-danger/10 text-danger" : "bg-brand/5"}`}
      data-testid="countdown"
      role="timer"
    >
      <Timer size={16} className="shrink-0" />
      <span>
        Qolgan vaqt: <b className="tabular-nums">{clock(left)}</b>
        <span className="font-normal text-hint"> · vaqt tugasa javoblar oʻzi topshiriladi</span>
      </span>
    </p>
  );
}
