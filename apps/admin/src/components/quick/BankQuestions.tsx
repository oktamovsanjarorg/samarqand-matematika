import type { AdminQuickTestDetail, QuickExpected } from "@samarqand/shared";
import { MathText } from "../MathText";

const LETTERS = "abcdef";

function rightText(k: QuickExpected | null): string {
  if (!k) return "—";
  if (k.t === "void") return "bekor qilingan";
  if (k.t === "choice") return k.v.map((x) => x.toUpperCase()).join(", ");
  if (k.t === "text") return k.v.join(" / ");
  return k.v;
}

/** T-343: bankdan olingan savollar — o'quvchi ko'radigan matn, variantlar va kalitdagi javob */
export function BankQuestions({ t }: { t: AdminQuickTestDetail }) {
  return (
    <ol className="space-y-2" aria-label="Savollar">
      {t.bank.map((b, i) => {
        const k = t.key[i] ?? null;
        const right = k?.t === "choice" ? k.v : [];
        return (
          <li key={`${b.id}-${i}`} className="card space-y-2" data-testid="bank-question">
            <div className="flex gap-2">
              <span className="font-bold text-brand">{i + 1}.</span>
              <MathText text={b.text} className="min-w-0 flex-1 break-words" />
            </div>
            {b.options.length > 0 && (
              <ul className="grid gap-1 sm:grid-cols-2">
                {b.options.map((o, j) => {
                  const l = LETTERS[j] ?? "";
                  const ok = right.includes(l);
                  return (
                    <li
                      key={l}
                      className={`flex gap-2 rounded-lg px-2 py-1 text-sm ${ok ? "bg-success/10 font-semibold" : ""}`}
                    >
                      <span>{l.toUpperCase()})</span>
                      <MathText text={o} className="min-w-0 flex-1 break-words" />
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="text-xs text-hint">Javob: {rightText(k)}</p>
          </li>
        );
      })}
    </ol>
  );
}
