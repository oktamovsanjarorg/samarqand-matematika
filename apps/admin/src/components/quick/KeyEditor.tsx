import {
  parseChoiceKey,
  type AdminQuickTestDetail,
  type QuickExpected,
  type QuickKey,
  type QuickSection,
} from "@samarqand/shared";
import { Block, Button } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { api } from "../../lib/api";
import { MathKeyboard } from "../MathKeyboard";
import { Foot } from "../offline/paper/Foot";
import { ChoiceRows, type Slots } from "./KeyRows";

/** Javoblarni ketma-ket yozish: "1a 2c 3b" yoki "acbd" (kirillcha ham) */
function ChoiceSection({ s, keyOf, setMany }: Slots) {
  const count = s.to - s.from + 1;
  const [text, setText] = useState("");
  const parsed = parseChoiceKey(text, count, s.options);
  const apply = (v: string) => {
    setText(v);
    if (v.trim())
      setMany(
        s.from,
        parseChoiceKey(v, count, s.options).letters.map((l) => (l ? { t: "choice", v: [l] } : null)),
      );
  };
  const done = Array.from({ length: count }, (_, i) => keyOf(s.from + i)).filter(Boolean).length;
  return (
    <>
      <Block>
        <label className="block">
          <span className="mb-1 block text-sub font-semibold">
            Javoblarni ketma-ket yozing ({s.from}–{s.to})
          </span>
          <textarea
            value={text}
            onChange={(e) => apply(e.target.value)}
            rows={2}
            placeholder="1a 2c 3b yoki acbd"
            aria-label={`${s.from}–${s.to} kalit matni`}
            className="w-full rounded-ctl border border-field bg-section px-3 py-2 font-mono text-base uppercase"
          />
        </label>
        {parsed.errors.map((e) => (
          <p key={e} className="text-sub text-danger" role="alert">
            {e}
          </p>
        ))}
        <p className="text-sub text-hint">
          {done} tasi yozildi{done < count ? `, yana ${count - done} tasi qoldi` : ""}. ✕ — savol bekor
          qilinadi (hammaga ball).
        </p>
      </Block>
      <ChoiceRows s={s} keyOf={keyOf} setMany={setMany} />
    </>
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
    <Block>
      <p className="mb-2 text-sub text-hint">{HINTS[s.type]}</p>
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
    </Block>
  );
}

/** Kalit (T-336): har bo'lim o'z turida; saqlansa topshirilganlar qayta baholanadi (BR-QT03) */
export function KeyEditor({ t, footer }: { t: AdminQuickTestDetail; footer: ReactNode }) {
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
  const slots = (s: QuickSection) => ({ s, keyOf, setMany });

  return (
    <>
      {t.sections.map((s) =>
        s.type === "choice" ? (
          <ChoiceSection key={s.from} {...slots(s)} />
        ) : (
          <OpenSection key={s.from} {...slots(s)} />
        ),
      )}
      <p
        className={`px-4 text-sub md:px-0 ${missing ? "text-danger" : "text-success"}`}
        data-testid="key-status"
      >
        {missing ? `${missing} ta savol javobi yoʻq` : `✓ ${key.length} ta javob tayyor`}
      </p>
      {save.isSuccess && !dirty && <p className="px-4 text-sub text-success md:px-0">Saqlandi</p>}
      {t.submitted > 0 && dirty && (
        <p className="px-4 text-sub text-hint md:px-0">
          Saqlansa {t.submitted} ta topshirilgan ish qayta baholanadi. Balli oʻzgargan oʻquvchiga natijasi
          ochiq boʻlsa bot xabar yuboradi, shuning uchun hamma tuzatishni birga saqlang.
        </p>
      )}
      {t.sections.some((s) => s.type === "numeric" || s.type === "expression") && <MathKeyboard />}
      {dirty ? (
        <Foot>
          <Button wide onClick={() => save.mutate()} disabled={save.isPending}>
            Kalitni saqlash
          </Button>
          {save.error && <p className="text-sub text-danger">{save.error.message}</p>}
        </Foot>
      ) : (
        footer
      )}
    </>
  );
}
