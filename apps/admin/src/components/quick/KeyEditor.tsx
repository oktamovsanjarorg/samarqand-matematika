import {
  parseChoiceKey,
  type AdminQuickTestDetail,
  type QuickExpected,
  type QuickKey,
  type QuickSection,
} from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { MathKeyboard } from "../MathKeyboard";
import { Button } from "../ui";

const LETTERS = "abcdef";

/** Katak bosilganda: a → b → … → bekor (✕) → bo'sh → a */
function nextChoice(cur: QuickExpected | null, options: number): QuickExpected | null {
  const order = [...LETTERS.slice(0, options)];
  if (!cur) return { t: "choice", v: ["a"] };
  if (cur.t === "void") return null;
  if (cur.t !== "choice") return { t: "choice", v: ["a"] };
  const i = order.indexOf(cur.v[cur.v.length - 1] ?? "");
  return i >= 0 && i < order.length - 1 ? { t: "choice", v: [order[i + 1] as string] } : { t: "void" };
}

const cellText = (k: QuickExpected | null) =>
  !k ? "·" : k.t === "void" ? "✕" : k.t === "choice" ? k.v.join("/").toUpperCase() : "";

type Slots = {
  s: QuickSection;
  keyOf: (q: number) => QuickExpected | null;
  setMany: (from: number, list: (QuickExpected | null)[]) => void;
};

/** Oldindan ko'rish jadvali: tegib tuzatish (utest 2.3) */
function KeyGrid(p: Slots) {
  const { s } = p;
  const count = s.to - s.from + 1;
  return (
    <ol className="grid grid-cols-5 gap-1 sm:grid-cols-10" aria-label="Kalit jadvali">
      {Array.from({ length: count }, (_, i) => {
        const q = s.from + i;
        const k = p.keyOf(q);
        return (
          <li key={q}>
            <button
              type="button"
              onClick={() => p.setMany(q, [nextChoice(k, s.options)])}
              aria-label={`${q}-savol: ${k?.t === "void" ? "bekor qilingan" : cellText(k) === "·" ? "javob yoʻq" : cellText(k)}`}
              className={`tap flex min-h-12 w-full flex-col items-center justify-center rounded-lg border text-sm ${k ? "border-brand/30 bg-brand/5" : "border-danger/40"}`}
            >
              <span className="text-[11px] text-hint">{q}</span>
              <span className="font-bold">{cellText(k)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function ChoiceSection(p: {
  s: QuickSection;
  keyOf: (q: number) => QuickExpected | null;
  setMany: (from: number, list: (QuickExpected | null)[]) => void;
}) {
  const { s } = p;
  const count = s.to - s.from + 1;
  const [text, setText] = useState("");
  const parsed = parseChoiceKey(text, count, s.options);
  const apply = (v: string) => {
    setText(v);
    if (v.trim())
      p.setMany(
        s.from,
        parseChoiceKey(v, count, s.options).letters.map((l) => (l ? { t: "choice", v: [l] } : null)),
      );
  };
  return (
    <div className="space-y-2">
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-hint">
          Javoblarni yozing ({s.from}–{s.to}):{" "}
          <span className="font-normal">abcd…, 1-a 2-b, kirillcha ham boʻladi</span>
        </span>
        <textarea
          value={text}
          onChange={(e) => apply(e.target.value)}
          rows={2}
          aria-label={`${s.from}–${s.to} kalit matni`}
          className="w-full rounded-xl border border-hint/25 bg-section px-3 py-2 font-mono text-base uppercase"
        />
      </label>
      {parsed.errors.map((e) => (
        <p key={e} className="text-sm text-danger" role="alert">
          {e}
        </p>
      ))}
      <KeyGrid s={s} keyOf={p.keyOf} setMany={p.setMany} />
      <p className="text-xs text-hint">
        Katakni bossangiz javob almashadi; ✕ — savol bekor qilinadi (hammaga ball).
      </p>
    </div>
  );
}

function valueOf(k: QuickExpected | null): string {
  if (!k || k.t === "void" || k.t === "choice") return "";
  return k.t === "text" ? k.v.join(" | ") : k.v;
}

function toExpected(type: QuickSection["type"], v: string): QuickExpected | null {
  const t = v.trim();
  if (!t) return null;
  if (type === "text")
    return {
      t: "text",
      v: t
        .split("|")
        .map((x) => x.trim())
        .filter(Boolean),
    };
  return type === "expression" ? { t: "expression", v: t } : { t: "numeric", v: t };
}

const HINTS: Record<string, string> = {
  numeric: "Son: 12, -0,5, 3/4, \\frac{3}{4}",
  expression: "Ifoda: 2(x+1), x^2-1 — teng shakllar ham toʻgʻri",
  text: "Soʻz: bir nechta toʻgʻri shakl boʻlsa | bilan ajrating",
};

function OpenSection(p: {
  s: QuickSection;
  keyOf: (q: number) => QuickExpected | null;
  setMany: (from: number, list: (QuickExpected | null)[]) => void;
}) {
  const { s } = p;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-hint">{HINTS[s.type]}</p>
      <ul className="space-y-1.5">
        {Array.from({ length: s.to - s.from + 1 }, (_, i) => {
          const q = s.from + i;
          const k = p.keyOf(q);
          return (
            <li key={q} className="flex items-center gap-2">
              <span className="w-8 text-right text-sm font-bold">{q}.</span>
              <input
                value={valueOf(k)}
                disabled={k?.t === "void"}
                onChange={(e) => p.setMany(q, [toExpected(s.type, e.target.value)])}
                aria-label={`${q}-savol javobi`}
                data-math="raw"
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-hint/25 bg-section px-3 text-sm disabled:opacity-50"
              />
              <button
                type="button"
                aria-pressed={k?.t === "void"}
                onClick={() => p.setMany(q, [k?.t === "void" ? null : { t: "void" }])}
                className={`tap min-h-10 rounded-lg px-2 text-xs font-semibold ${k?.t === "void" ? "bg-danger text-white" : "text-hint"}`}
              >
                Bekor
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Kalit (T-336): har bo'lim o'z turida; saqlansa topshirilganlar qayta baholanadi (BR-QT03) */
export function KeyEditor({ t }: { t: AdminQuickTestDetail }) {
  const [key, setKey] = useState<QuickKey>(t.key);
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => api.put<AdminQuickTestDetail>(`/admin/quick-tests/${t.id}/key`, { key }),
    onSuccess: (d) => qc.setQueryData(["quick", t.id], d),
  });
  const keyOf = (q: number) => key[q - 1] ?? null;
  const setMany = (from: number, list: (QuickExpected | null)[]) =>
    setKey((prev) =>
      prev.map((k, i) => (i >= from - 1 && i < from - 1 + list.length ? (list[i - from + 1] ?? null) : k)),
    );
  const missing = key.filter((k) => !k).length;
  const dirty = JSON.stringify(key) !== JSON.stringify(t.key);

  return (
    <div className="space-y-4">
      {t.sections.map((s) => (
        <section key={s.from} className="space-y-2 rounded-xl border border-hint/15 p-3">
          {s.type === "choice" ? (
            <ChoiceSection s={s} keyOf={keyOf} setMany={setMany} />
          ) : (
            <OpenSection s={s} keyOf={keyOf} setMany={setMany} />
          )}
        </section>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => save.mutate()} busy={save.isPending} disabled={!dirty}>
          Kalitni saqlash
        </Button>
        <span className={`text-sm ${missing ? "text-danger" : "text-success"}`} data-testid="key-status">
          {missing ? `${missing} ta savol javobi yoʻq` : `✓ ${key.length} ta javob tayyor`}
        </span>
        {save.isSuccess && !dirty && <span className="text-sm text-success">Saqlandi</span>}
      </div>
      {t.submitted > 0 && dirty && (
        <p className="text-sm text-hint">
          Saqlansa {t.submitted} ta topshirilgan ish qayta baholanadi. Balli oʻzgargan oʻquvchiga natijasi
          ochiq boʻlsa bot xabar yuboradi, shuning uchun hamma tuzatishni birga saqlang.
        </p>
      )}
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
      {t.sections.some((s) => s.type === "numeric" || s.type === "expression") && <MathKeyboard />}
    </div>
  );
}
