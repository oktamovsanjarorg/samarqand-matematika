import {
  abilityScore,
  calibrate,
  difficultyWeights,
  milliyScore,
  RASCH_MIN_SAMPLE,
  type Response01,
} from "@samarqand/math";
import { gradeOf, type ExamGrade, type OfflineRasch, type OfflineScoring } from "@samarqand/shared";
import { LEGACY_FORMULA, SCORING_FORMULA } from "../common/formula";

export interface OfflineScore {
  correct: number;
  wrong: number;
  blank: number;
  percent: number;
  /** Shkala balli (Milliy sertifikat: 0..75) */
  score: number;
  grade: string | null;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

function counts(answers: string) {
  const marks = [...answers];
  const correct = marks.filter((x) => x === "c").length;
  const blank = marks.filter((x) => x === "b" || x === "-").length;
  return { correct, wrong: marks.length - correct - blank, blank };
}

/**
 * T-310: oddiy hisob: har to'g'ri javob 1 ball, eng ko'pi savollar soni, daraja yo'q. Savol og'irligi 1
 * (Rasch jadvali "teng" bo'lib saqlanadi: natija kartasi va bo'limlar shu og'irlik bilan hisoblanadi)
 */
function scorePlain(answers: string[]): { rasch: OfflineRasch; rows: OfflineScore[]; scaleMax: number } {
  const L = answers[0]?.length ?? 0;
  const n = answers.length || 1;
  const rows = answers.map((a) => {
    const c = counts(a);
    return { ...c, percent: L ? r1((c.correct / L) * 100) : 0, score: c.correct, grade: null };
  });
  const items = Array.from({ length: L }, (_, j) => ({
    q: j + 1,
    b: 0,
    w: 1,
    correctPct: r1((answers.filter((a) => a[j] === "c").length / n) * 100),
  }));
  return { rasch: { calibrated: false, n: answers.length, items }, rows, scaleMax: L };
}

/** Tanlangan tahlil turi bo'yicha (T-310); shkala ham qaytadi */
export function scoreBy(
  scoring: OfflineScoring,
  answers: string[],
  t: { scaleMax: number; grades: ExamGrade[] },
  formula = SCORING_FORMULA,
): { rasch: OfflineRasch; rows: OfflineScore[]; scaleMax: number } {
  if (scoring === "PLAIN") return scorePlain(answers);
  return { ...scoreOffline(answers, t, formula), scaleMax: t.scaleMax };
}

/**
 * Offline test bahosi (T-180, BR-G04): mock bilan bir xil Rasch (BR-M05). Kamida RASCH_MIN_SAMPLE
 * qatnashchi bo'lsa savol qiyinliklari shu natijalardan hisoblanadi va qiyin savol og'irroq bo'ladi;
 * kam bo'lsa hamma savol teng (og'irlik 1). Shkala va darajalar faol imtihon shablonidan.
 */
export function scoreOffline(
  answers: string[],
  t: { scaleMax: number; grades: ExamGrade[] },
  formula = SCORING_FORMULA,
): { rasch: OfflineRasch; rows: OfflineScore[] } {
  const scoreRow = formula === LEGACY_FORMULA ? abilityScore : milliyScore;
  const L = answers[0]?.length ?? 0;
  const matrix = answers.map((a) => [...a].map((x) => (x === "c" ? 1 : 0)) as Response01[]);
  const calibrated = answers.length >= RASCH_MIN_SAMPLE;
  const b = calibrated ? calibrate(matrix) : new Array<number>(L).fill(0);
  const w = calibrated ? difficultyWeights(b) : b.map(() => 1);
  const rows = answers.map((a, i) => {
    const c = counts(a);
    const score = scoreRow(matrix[i] ?? [], w, t.scaleMax);
    return { ...c, percent: L ? r1((c.correct / L) * 100) : 0, score, grade: gradeOf(score, t.grades) };
  });
  const n = answers.length || 1;
  const items = b.map((x, j) => ({
    q: j + 1,
    b: r3(x),
    w: r3(w[j] ?? 1),
    correctPct: r1((matrix.reduce((s, m) => s + (m[j] ?? 0), 0) / n) * 100),
  }));
  return { rasch: { calibrated, n: answers.length, items }, rows };
}
