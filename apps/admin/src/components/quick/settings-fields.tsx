import { formatDate } from "../../lib/labels";
import { fromLocalInput } from "../../lib/weekly";
import type { QuickDraft } from "../../lib/quick";
import {
  CountStepper,
  DraftRequired,
  field,
  GroupPicks,
  Labeled,
  PolicySelect,
  TimeFields,
} from "./QuickForm";
import { SectionsEditor } from "./SectionsEditor";
import { POLICY_LABELS } from "@samarqand/shared";

export type Field = "title" | "questions" | "groups" | "time" | "duration" | "result" | "answers" | "draft";

type Set = (p: Partial<QuickDraft>) => void;

const date = (v: string) => (v ? formatDate(fromLocalInput(v)) : "");

/** Qatordagi qiymat (panel-15, "Sozlash") */
export function valueOf(f: Field, d: QuickDraft, groupNames: string[]): string {
  const values: Record<Field, () => string> = {
    title: () => d.title,
    questions: () => `${d.questionCount} ta`,
    groups: () => (d.groupIds.length ? groupNames.join(", ") : "Hamma oʻquvchi"),
    time: () =>
      [d.opens && `${date(d.opens)} dan`, d.closes && `${date(d.closes)} gacha`].filter(Boolean).join(" ") ||
      "Cheklovsiz",
    duration: () => (d.durationMin ? `${d.durationMin} daqiqa` : "Cheklovsiz"),
    result: () => POLICY_LABELS[d.showResult],
    answers: () => POLICY_LABELS[d.showAnswers],
    draft: () => (d.draftRequired ? "Majburiy" : "Ixtiyoriy"),
  };
  return values[f]();
}

export const TITLES: Record<Field, string> = {
  title: "Test nomi",
  questions: "Savollar",
  groups: "Kimga",
  time: "Ochiq vaqti",
  duration: "Ishlash vaqti",
  result: "Natija",
  answers: "Toʻgʻri javoblar",
  draft: "Qoralama rasmi",
};

/** Oynadagi maydon: bitta sozlama */
export function Editor({ f, d, set }: { f: Field; d: QuickDraft; set: Set }) {
  switch (f) {
    case "title":
      return (
        <Labeled label="Test nomi">
          <input
            value={d.title}
            maxLength={120}
            onChange={(e) => set({ title: e.target.value })}
            className={field}
          />
        </Labeled>
      );
    case "questions":
      return (
        <>
          <CountStepper d={d} set={set} />
          <SectionsEditor d={d} set={set} />
        </>
      );
    case "groups":
      return <GroupPicks d={d} set={set} />;
    case "draft":
      return <DraftRequired d={d} set={set} />;
    case "time":
    case "duration":
      return <TimeFields d={d} set={set} only={f} />;
    case "result":
      return (
        <PolicySelect label="Natija" value={d.showResult} onChange={(showResult) => set({ showResult })} />
      );
    case "answers":
      return (
        <PolicySelect
          label="Toʻgʻri javoblar"
          value={d.showAnswers}
          onChange={(showAnswers) => set({ showAnswers })}
        />
      );
  }
}
