import { QUICK_BANK_MAX, quickFromBankInput, type QuickFromBankInput } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { field } from "./QuickForm";
import { Button, SkeletonList } from "../ui";
import { api } from "../../lib/api";
import { useTree } from "../../lib/content";
import { DIFFICULTY_LABELS } from "../../lib/questions";

/** Mavzular: kurs bo'yicha, savoli bor mavzular belgilanadi */
function TopicPicks(p: { picked: string[]; toggle: (id: string) => void }) {
  const tree = useTree();
  if (tree.isPending) return <SkeletonList rows={2} />;
  const courses = (tree.data ?? [])
    .map((c) => ({ ...c, topics: c.topics.filter((t) => t.questionCount > 0) }))
    .filter((c) => c.topics.length);
  if (!courses.length) return <p className="text-sm text-hint">Savollar bankida hali savol yoʻq</p>;
  return (
    <div className="space-y-3" role="group" aria-label="Mavzular">
      {courses.map((c) => (
        <div key={c.id} className="space-y-1.5">
          <p className="text-xs font-semibold text-hint">{c.title}</p>
          <div className="flex flex-wrap gap-1.5">
            {c.topics.map((t) => {
              const on = p.picked.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => p.toggle(t.id)}
                  className={`tap min-h-10 rounded-full border px-3.5 text-left text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-hint/25 bg-section"}`}
                >
                  {t.title} <span className="font-normal opacity-70">· {t.questionCount}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Qiyinlik va savollar soni */
function Filters(p: {
  difficulty: number | null;
  setDifficulty: (d: number | null) => void;
  count: number;
  setCount: (n: number) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-hint">Qiyinlik</span>
        <select
          value={p.difficulty ?? ""}
          onChange={(e) => p.setDifficulty(e.target.value ? Number(e.target.value) : null)}
          className={field}
        >
          <option value="">Hammasi</option>
          {[1, 2, 3].map((d) => (
            <option key={d} value={d}>
              {DIFFICULTY_LABELS[d]}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-hint">Savollar soni (koʻpi bilan {QUICK_BANK_MAX})</span>
        <input
          inputMode="numeric"
          value={p.count || ""}
          onChange={(e) => p.setCount(Math.min(QUICK_BANK_MAX, Number(e.target.value.replace(/\D/g, ""))))}
          aria-label="Savollar soni"
          className={field}
        />
      </label>
    </div>
  );
}

function useCreate(body: QuickFromBankInput) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => {
      const r = quickFromBankInput.safeParse(body);
      if (!r.success) throw new Error(r.error.issues[0]?.message ?? "Maʼlumot notoʻgʻri");
      return api.post<{ id: string }>("/admin/quick-tests/from-bank", r.data);
    },
    onSuccess: ({ id }) => {
      void qc.invalidateQueries({ queryKey: ["quick-tests"] });
      navigate(`/tests/${id}`);
    },
  });
}

/** T-343: savollar bankidan tez test — mavzu, qiyinlik, N ta savol; kalit bankdan, fayl kerak emas */
export function BankForm() {
  const [title, setTitle] = useState("");
  const [topicIds, setTopicIds] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<number | null>(null);
  const [count, setCount] = useState(20);
  const create = useCreate({ title, topicIds, difficulty, count });
  const toggle = (id: string) =>
    setTopicIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  return (
    <div className="space-y-4">
      <p className="text-sm text-hint">
        Tanlangan mavzulardan savollar tasodifan olinadi. Toʻgʻri javoblar bankdan, oʻquvchi savollarni
        ilovada formulalar bilan koʻradi. Bir nechta toʻgʻri javobli, moslashtirish va yozma savollar
        olinmaydi.
      </p>
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-hint">Test nomi</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Masalan: Kasrlar — takrorlash"
          maxLength={120}
          className={`${field} text-base`}
        />
      </label>
      <TopicPicks picked={topicIds} toggle={toggle} />
      <Filters difficulty={difficulty} setDifficulty={setDifficulty} count={count} setCount={setCount} />
      <Button
        onClick={() => create.mutate()}
        busy={create.isPending}
        disabled={title.trim().length < 2 || !topicIds.length || !count}
      >
        Testni yigʻish
      </Button>
      {create.error && (
        <p className="text-sm text-danger" role="alert">
          {create.error.message}
        </p>
      )}
    </div>
  );
}
