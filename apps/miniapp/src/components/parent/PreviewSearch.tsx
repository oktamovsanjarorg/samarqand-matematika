import type { ViewStudent } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useSwitchView } from "../../lib/staff-view";

const MIN = 2;

function useFound(text: string) {
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const enabled = q.length >= MIN && text.trim().length >= MIN;
  const found = useQuery({
    queryKey: ["view-students", q],
    queryFn: () => api<ViewStudent[]>(`/auth/view/students?q=${encodeURIComponent(q)}`),
    enabled,
  });
  return enabled ? found : null;
}

function Found(p: { rows: ViewStudent[]; busy: boolean; onPick: (s: ViewStudent) => void }) {
  return (
    <ul className="card divide-y divide-hint/10 p-0" aria-label="Topilgan oʻquvchilar">
      {p.rows.map((s) => (
        <li key={s.id}>
          <button
            type="button"
            disabled={p.busy}
            className="tap w-full px-4 py-3 text-left"
            onClick={() => p.onPick(s)}
          >
            <span className="block text-sm font-semibold">{s.name}</span>
            <span className="block text-xs text-hint">{s.group ?? "Guruhsiz"}</span>
          </button>
        </li>
      ))}
      {!p.rows.length && <li className="px-4 py-3 text-sm text-hint">Oʻquvchi topilmadi</li>}
    </ul>
  );
}

/** T-373: xodim uchun: istalgan o'quvchini tanlab, uning ota-onasi ko'radigan sahifani ochish */
export function PreviewSearch({ onPicked }: { onPicked: (studentId: string) => void }) {
  const [text, setText] = useState("");
  const found = useFound(text);
  const open = useSwitchView();
  const pick = (s: ViewStudent) =>
    open.mutate(
      { view: "PARENT", studentId: s.id },
      {
        onSuccess: () => {
          setText("");
          onPicked(s.studentId);
        },
      },
    );
  const error = open.error ?? found?.error;
  return (
    <div className="space-y-2" data-testid="preview-search">
      <label className="flex items-center gap-2 rounded-2xl border border-hint/15 bg-section px-3">
        <Search size={18} className="shrink-0 text-hint" aria-hidden="true" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Oʻquvchini tanlang: ism yoki telefon"
          aria-label="Oʻquvchini qidirish"
          className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-hint"
        />
      </label>
      <p className="px-1 text-xs text-hint">
        Faqat sizga koʻrinadi: tanlangan oʻquvchining ota-onasi nimani koʻrishini ochadi.
      </p>
      {error && <p className="px-1 text-sm text-danger">{error.message}</p>}
      {found?.data && <Found rows={found.data} busy={open.isPending} onPick={pick} />}
    </div>
  );
}
