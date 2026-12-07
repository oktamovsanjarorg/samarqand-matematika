import {
  parseSectionsText,
  sectionsToText,
  type AdminOfflineTestDetail,
  type OfflinePreview,
  type OfflineScoring,
  type OfflineSection,
} from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { tashkentToday, useGroups } from "../../lib/groups";
import { Button } from "../ui";
import { TablePicker } from "../TablePicker";
import { PreviewView } from "./PreviewView";
import { SectionsField } from "./SectionsField";

const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";

type Head = { title: string; date: string; groupIds: string[] };

const SCORINGS: { key: OfflineScoring; title: string; hint: string }[] = [
  { key: "PLAIN", title: "Oddiy", hint: "Har toʻgʻri javob 1 ball. Ball = toʻgʻri javoblar soni." },
  {
    key: "RASCH",
    title: "Rasch boʻyicha",
    hint: "Milliy sertifikat kabi: qiyin savol koʻproq ball, 75 ballik shkala va daraja.",
  },
];

/** T-310: tahlildan oldin ustoz tanlaydi; tanlanmaguncha fayl tekshirilmaydi */
function ScoringPick({ v, set }: { v: OfflineScoring | null; set: (s: OfflineScoring) => void }) {
  return (
    <fieldset className="space-y-1.5" data-testid="offline-scoring">
      <legend className="text-sm font-semibold">Qanday tahlil qilay?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {SCORINGS.map((s) => {
          const on = v === s.key;
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={on}
              onClick={() => set(s.key)}
              className={`tap rounded-xl border p-3 text-left ${on ? "border-brand bg-brand-soft" : "border-hint/25 bg-section"}`}
            >
              <span className="block font-bold">{s.title}</span>
              <span className="block text-xs text-hint">{s.hint}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** T-284 (ustoz so'rovi 1): bir nechta guruh tanlanadi; birinchisi asosiy. Hech biri: guruhsiz */
function GroupPicks({ v, set }: { v: Head; set: (h: Head) => void }) {
  const groups = useGroups();
  const active = (groups.data ?? []).filter((g) => g.isActive);
  if (!active.length) return null;
  const toggle = (id: string) =>
    set({
      ...v,
      groupIds: v.groupIds.includes(id) ? v.groupIds.filter((x) => x !== id) : [...v.groupIds, id],
    });
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold">
        Guruhlar <span className="font-normal text-hint">(bir nechtasini tanlash mumkin)</span>
      </p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Guruhlar">
        {active.map((g) => {
          const on = v.groupIds.includes(g.id);
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(g.id)}
              className={`tap min-h-10 rounded-full border px-3.5 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-hint/25 bg-section"}`}
            >
              {g.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function HeadFields({ v, set }: { v: Head; set: (h: Head) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <input
        value={v.title}
        onChange={(e) => set({ ...v, title: e.target.value })}
        placeholder="Test nomi"
        aria-label="Test nomi"
        className={field}
      />
      <input
        type="date"
        value={v.date}
        max={tashkentToday()}
        onChange={(e) => set({ ...v, date: e.target.value })}
        aria-label="Sana"
        className={field}
      />
    </div>
  );
}

/** Matndagi fan bo'limlari: xato bo'lsa sababi, bo'sh bo'lsa skaner bo'limlari olinadi */
function readSections(text: string, n: number): { list: OfflineSection[] } | { error: string } {
  try {
    return { list: parseSectionsText(text, n) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Boʻlimlar notoʻgʻri" };
  }
}

function useImport() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [head, setHead] = useState<Head>({ title: "", date: tashkentToday(), groupIds: [] });
  const [csv, setCsv] = useState("");
  const [text, setText] = useState("");
  const [scoring, setScoring] = useState<OfflineScoring | null>(null);
  const body = { csv, groupIds: head.groupIds, scoring };
  const preview = useMutation({
    mutationFn: () => api.post<OfflinePreview>("/admin/offline-tests/preview", body),
    onSuccess: (p) => {
      const suggested = p.savedSections ?? p.fileSections;
      if (!text.trim() && suggested.length) setText(sectionsToText(suggested));
      if (!head.title.trim() && p.exam) setHead({ ...head, title: p.exam });
    },
  });
  const p = preview.data;
  const sections = p ? readSections(text, p.questionCount) : null;
  const save = useMutation({
    mutationFn: () =>
      api.post<AdminOfflineTestDetail>("/admin/offline-tests", {
        ...body,
        title: head.title,
        date: head.date,
        sections: sections && "list" in sections ? sections.list : [],
      }),
    onSuccess: (t) => {
      void qc.invalidateQueries({ queryKey: ["offline"] });
      navigate(`/offline/${t.id}`);
    },
  });
  const ok = !!p?.rows.length && !!sections && "list" in sections && head.title.trim().length >= 2;
  const pickScoring = (s: OfflineScoring) => {
    setScoring(s);
    preview.reset();
  };
  return { head, setHead, csv, setCsv, text, setText, preview, p, sections, save, ok, scoring, pickScoring };
}

/** Skaner eksporti yoki Q1..Qn jadval → tahlil turi (T-310) → oldindan ko'rish (ball, daraja, moslash) → fan bo'limlari → saqlash */
export function ImportForm() {
  const { head, setHead, csv, setCsv, text, setText, preview, p, sections, save, ok, scoring, pickScoring } =
    useImport();
  return (
    <section className="card space-y-3">
      <h2 className="font-bold">Natijalarni yuklash</h2>
      <p className="text-sm text-hint">
        Skaner eksporti (Q 1 Marks …) yoki Excel/CSV jadval: ism ustuni (Ism yoki F.I.O), ixtiyoriy Telefon,
        Q1, Q2 … ustunlarida 1 (toʻgʻri), 0 (xato) yoki boʻsh.
      </p>
      <HeadFields v={head} set={setHead} />
      <GroupPicks v={head} set={setHead} />
      <TablePicker
        onText={(t) => {
          setCsv(t);
          preview.reset();
        }}
      />
      <ScoringPick v={scoring} set={pickScoring} />
      <Button
        variant="secondary"
        onClick={() => preview.mutate()}
        busy={preview.isPending}
        disabled={!csv || !scoring}
      >
        Tahlil qilish
      </Button>
      {csv && !scoring && <p className="text-xs text-hint">Avval tahlil turini tanlang.</p>}
      {preview.error && <p className="text-sm text-danger">{preview.error.message}</p>}
      {p && (
        <>
          <PreviewView p={p} />
          <SectionsField
            value={text}
            onChange={setText}
            questionCount={p.questionCount}
            error={sections && "error" in sections ? sections.error : null}
          />
          <Button onClick={() => save.mutate()} busy={save.isPending} disabled={!ok}>
            Saqlash
          </Button>
          {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
        </>
      )}
    </section>
  );
}
