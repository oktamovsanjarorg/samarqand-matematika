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
import { api } from "../../../lib/api";
import { tashkentToday } from "../../../lib/groups";

export type Step = 1 | 2 | 3;
export interface Head {
  title: string;
  date: string;
  groupIds: string[];
}
/** Topilmagan qator uchun ustoz tanlagan o'quvchi (saqlangandan keyin biriktiriladi) */
export interface Pick {
  userId: string;
  name: string;
}

/** Matndagi fan bo'limlari: xato bo'lsa sababi, bo'sh bo'lsa skaner bo'limlari olinadi */
export function readSections(text: string, n: number): { list: OfflineSection[] } | { error: string } {
  try {
    return { list: parseSectionsText(text, n) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Boʻlimlar notoʻgʻri" };
  }
}

interface Saved {
  head: Head;
  csv: string;
  scoring: OfflineScoring;
  sections: OfflineSection[];
  picks: Record<number, Pick>;
  publish: boolean;
}

/** Yaratish → tanlangan ismlarni biriktirish → (xohlasa) e'lon qilish */
async function saveTest(s: Saved) {
  const { head, csv, scoring, sections } = s;
  const t = await api.post<AdminOfflineTestDetail>("/admin/offline-tests", {
    csv,
    scoring,
    sections,
    groupIds: head.groupIds,
    title: head.title,
    date: head.date,
  });
  const failed: string[] = [];
  for (const row of t.rows) {
    const pick = s.picks[row.line];
    if (!pick || row.userId) continue;
    await api
      .patch(`/admin/offline-tests/${t.id}/results/${row.id}`, { userId: pick.userId })
      .catch(() => failed.push(row.name));
  }
  // Biriktirishda xato bo'lsa e'lon qilinmaydi: ustoz test sahifasida tekshirib e'lon qiladi
  if (s.publish && !failed.length) await api.post(`/admin/offline-tests/${t.id}/publish`);
  return { id: t.id, failed };
}

function useSave() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: saveTest,
    onSuccess: ({ id, failed }) => {
      void qc.invalidateQueries({ queryKey: ["offline"] });
      navigate(`/offline/${id}`, { replace: true, state: { failed } });
    },
  });
}

/** R-10 (panel-14): qog'oz test holati: fayl → ismlar → e'lon. Fayl tanlanganda bir marta tahlil qilinadi */
export function usePaper() {
  const [step, setStep] = useState<Step>(1);
  const [head, setHead] = useState<Head>({ title: "", date: tashkentToday(), groupIds: [] });
  const [csv, setCsv] = useState("");
  const [picks, setPicks] = useState<Record<number, Pick>>({});
  const [scoring, setScoring] = useState<OfflineScoring | null>(null);
  const [text, setText] = useState("");
  const preview = useMutation({
    mutationFn: (v: { csv: string; scoring: OfflineScoring }) =>
      api.post<OfflinePreview>("/admin/offline-tests/preview", {
        ...v,
        groupIds: head.groupIds,
        date: head.date,
      }),
    onSuccess: (p) => {
      const suggested = p.savedSections ?? p.fileSections;
      setText((old) => old || sectionsToText(suggested));
      setHead((h) => (h.title.trim() || !p.exam ? h : { ...h, title: p.exam }));
    },
  });
  const save = useSave();
  const pickFile = (next: string) => {
    setCsv(next);
    setPicks({});
    setText("");
    preview.reset();
    if (next) preview.mutate({ csv: next, scoring: scoring ?? "PLAIN" });
  };
  const toNames = () => preview.mutate({ csv, scoring: scoring ?? "PLAIN" }, { onSuccess: () => setStep(2) });
  const pickScoring = (s: OfflineScoring) => {
    setScoring(s);
    preview.mutate({ csv, scoring: s });
  };
  const data = preview.data;
  const sections = data ? readSections(text, data.questionCount) : null;
  const submit = (publish: boolean) => {
    if (!scoring || !sections || !("list" in sections)) return;
    save.mutate({ head, csv, scoring, sections: sections.list, picks, publish });
  };
  return {
    ...{ step, setStep, head, setHead, csv, pickFile, toNames, preview, data },
    ...{ picks, setPicks, scoring, pickScoring, text, setText, sections, save, submit },
  };
}

export type Paper = ReturnType<typeof usePaper>;
