import { useEffect, useState } from "react";
import { onNotice, type NoticeMessage } from "../lib/notice";

const SHOW_MS = 4000;
/** T-406: "Qaytarish" tugmasi bor xabar uzoqroq turadi */
const ACTION_MS = 12_000;

function Message({ msg, onClose }: { msg: NoticeMessage; onClose: () => void }) {
  const { action } = msg;
  return (
    <div
      data-testid="notice"
      className={`flex max-w-md items-center gap-3 rounded-xl bg-section px-4 text-sm font-semibold shadow-lg ring-1 ring-hint/20 ${action ? "pointer-events-auto py-1.5" : "py-3"} ${msg.tone === "success" ? "text-success" : "text-danger"}`}
    >
      <p>{msg.text}</p>
      {action && (
        <button
          type="button"
          onClick={() => {
            onClose();
            action.run();
          }}
          className="tap min-h-11 shrink-0 rounded-ctl bg-soft px-3.5 text-brand"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

/**
 * T-309: pastki panel ustida qisqa xabar; ekran o'quvchi o'qiydi (aria-live). T-406: tugmali xabar tepada chiqadi
 * (pastdagi amal panelini yopmaydi) va sahifa almashsa ham turadi
 */
export function Notice() {
  const [msg, setMsg] = useState<NoticeMessage | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onNotice((n) => {
      setMsg(n);
      clearTimeout(timer);
      timer = setTimeout(() => setMsg(null), n.action ? ACTION_MS : SHOW_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);
  const place = msg?.action ? "top-[calc(var(--top-bar)+0.75rem)]" : "bottom-20 lg:bottom-6";
  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 ${place}`}
      aria-live="polite"
    >
      {msg && <Message msg={msg} onClose={() => setMsg(null)} />}
    </div>
  );
}
