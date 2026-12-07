import { useEffect, useState } from "react";
import { onNotice, type NoticeMessage } from "../lib/notice";

const SHOW_MS = 4000;

/** T-309: pastki panel ustida qisqa xabar; ekran o'quvchi o'qiydi (aria-live) */
export function Notice() {
  const [msg, setMsg] = useState<NoticeMessage | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onNotice((n) => {
      setMsg(n);
      clearTimeout(timer);
      timer = setTimeout(() => setMsg(null), SHOW_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6"
      aria-live="polite"
    >
      {msg && (
        <p
          data-testid="notice"
          className={`max-w-md rounded-xl bg-section px-4 py-3 text-sm font-semibold shadow-lg ring-1 ring-hint/20 ${msg.tone === "success" ? "text-success" : "text-danger"}`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
