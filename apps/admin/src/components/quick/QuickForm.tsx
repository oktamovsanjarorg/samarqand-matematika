import { QUICK_MAX_QUESTIONS, QUICK_POLICIES, POLICY_LABELS, type QuickPolicy } from "@samarqand/shared";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useGroups } from "../../lib/groups";
import { resize, type QuickDraft } from "../../lib/quick";
import { SectionsEditor } from "./SectionsEditor";

export const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";
type Set = (p: Partial<QuickDraft>) => void;

/** Savollar soni: klaviatura ochmasdan − / + (utest "sanoq qatori"), istasa yozadi */
export function CountStepper({ d, set }: { d: QuickDraft; set: Set }) {
  const to = (n: number) => {
    const c = Math.max(1, Math.min(QUICK_MAX_QUESTIONS, n || 1));
    set({ questionCount: c, sections: resize(d.sections, c) });
  };
  const btn = "tap flex h-12 w-14 items-center justify-center rounded-xl bg-brand/10 text-brand";
  return (
    <div className="space-y-1">
      <span className="text-xs font-semibold text-hint">Savollar soni</span>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} onClick={() => to(d.questionCount - 1)} aria-label="Bitta kam">
          <Minus size={20} />
        </button>
        <input
          inputMode="numeric"
          value={d.questionCount}
          onChange={(e) => to(Number(e.target.value.replace(/\D/g, "")))}
          aria-label="Savollar soni"
          className={`${field} h-12 flex-1 text-center text-lg font-bold`}
        />
        <button type="button" className={btn} onClick={() => to(d.questionCount + 1)} aria-label="Bitta koʻp">
          <Plus size={20} />
        </button>
      </div>
    </div>
  );
}

export function GroupPicks({ d, set }: { d: QuickDraft; set: Set }) {
  const active = (useGroups().data ?? []).filter((g) => g.isActive);
  if (!active.length) return null;
  const toggle = (id: string) =>
    set({ groupIds: d.groupIds.includes(id) ? d.groupIds.filter((x) => x !== id) : [...d.groupIds, id] });
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-hint">Kimga (tanlanmasa — hamma oʻquvchiga)</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Guruhlar">
        {active.map((g) => {
          const on = d.groupIds.includes(g.id);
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

export function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-hint">{label}</span>
      {children}
    </label>
  );
}

export function PolicySelect(p: { label: string; value: QuickPolicy; onChange: (v: QuickPolicy) => void }) {
  return (
    <Labeled label={p.label}>
      <select value={p.value} onChange={(e) => p.onChange(e.target.value as QuickPolicy)} className={field}>
        {QUICK_POLICIES.map((x) => (
          <option key={x} value={x}>
            {POLICY_LABELS[x]}
          </option>
        ))}
      </select>
    </Labeled>
  );
}

export function TimeFields({ d, set, only }: { d: QuickDraft; set: Set; only?: "time" | "duration" }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {only !== "duration" && (
        <>
          <Labeled label="Ochiladi (ixtiyoriy)">
            <input
              type="datetime-local"
              value={d.opens}
              onChange={(e) => set({ opens: e.target.value })}
              className={field}
            />
          </Labeled>
          <Labeled label="Yopiladi (ixtiyoriy)">
            <input
              type="datetime-local"
              value={d.closes}
              onChange={(e) => set({ closes: e.target.value })}
              className={field}
            />
          </Labeled>
        </>
      )}
      {only !== "time" && (
        <Labeled label="Vaqt, daqiqa (ixtiyoriy)">
          <input
            inputMode="numeric"
            value={d.durationMin ?? ""}
            onChange={(e) => set({ durationMin: Number(e.target.value.replace(/\D/g, "")) || null })}
            placeholder="Cheklovsiz"
            className={field}
          />
        </Labeled>
      )}
    </div>
  );
}

/** T-404: qoralama (chernovik) rasmi majburiy bo'lsin */
export function DraftRequired({ d, set }: { d: QuickDraft; set: Set }) {
  return (
    <label className="flex min-h-11 items-start gap-2 text-sm">
      <input
        type="checkbox"
        checked={d.draftRequired}
        onChange={(e) => set({ draftRequired: e.target.checked })}
        className="mt-1 h-5 w-5"
      />
      <span>
        Qoralama rasmi majburiy
        <span className="block text-xs text-hint">
          Oʻquvchi topshirishdan oldin qoralamasini (chernovik) yuklashi shart. Yuklamasa topshira olmaydi.
        </span>
      </span>
    </label>
  );
}

/** Ochiq bo'lishi kerakmi: standartdan farq qiladigan sozlama bo'lsa (yashirin sozlama qolmasin) */
const customized = (d: QuickDraft) =>
  d.sections.length > 1 ||
  d.sections[0]?.type !== "choice" ||
  d.groupIds.length > 0 ||
  !!d.opens ||
  !!d.closes ||
  d.durationMin !== null ||
  d.showResult !== "NOW" ||
  d.showAnswers !== "AFTER_CLOSE" ||
  d.draftRequired;

function Advanced({ d, set, locked }: { d: QuickDraft; set: Set; locked?: boolean }) {
  const [open, setOpen] = useState(() => customized(d));
  return (
    <section className="rounded-xl border border-hint/15">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="tap flex min-h-12 w-full items-center justify-between px-3 text-sm font-semibold"
      >
        Qoʻshimcha sozlamalar
        <ChevronDown size={18} className={open ? "rotate-180" : ""} />
      </button>
      {open && (
        <div className="space-y-4 border-t border-hint/15 p-3">
          {!locked && <SectionsEditor d={d} set={set} />}
          <GroupPicks d={d} set={set} />
          <TimeFields d={d} set={set} />
          <div className="grid gap-3 sm:grid-cols-2">
            <PolicySelect
              label="Natija"
              value={d.showResult}
              onChange={(showResult) => set({ showResult })}
            />
            <PolicySelect
              label="Toʻgʻri javoblar"
              value={d.showAnswers}
              onChange={(showAnswers) => set({ showAnswers })}
            />
          </div>
          <DraftRequired d={d} set={set} />
        </div>
      )}
    </section>
  );
}

/** Test sozlamalari: ekranda ikki maydon (nom, savollar soni), qolgani yopiq bo'limda (utest 2.1) */
/** locked: bankdan yig'ilgan testda (T-343) savollar soni va bo'limlar bankka bog'langan */
export function QuickForm({ d, set, locked }: { d: QuickDraft; set: Set; locked?: boolean }) {
  return (
    <div className="space-y-4">
      <Labeled label="Test nomi">
        <input
          value={d.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="Masalan: 9-sinf, kasrlar — 1-sinov"
          maxLength={120}
          className={`${field} text-base`}
        />
      </Labeled>
      {locked ? (
        <p className="text-sm text-hint">{d.questionCount} ta savol, savollar bankidan</p>
      ) : (
        <CountStepper d={d} set={set} />
      )}
      <Advanced d={d} set={set} locked={locked} />
    </div>
  );
}
