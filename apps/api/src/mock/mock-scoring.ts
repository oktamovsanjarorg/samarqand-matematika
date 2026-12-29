import {
  abilityScore,
  calibrate,
  difficultyWeights,
  milliyScore,
  RASCH_MIN_SAMPLE,
  type Response01,
} from "@samarqand/math";
import {
  approxScaled,
  examMaxRaw,
  examQuestionCount,
  MILLIY_PRESET,
  type ExamTemplateInput,
} from "@samarqand/shared";
import { LEGACY_FORMULA, SCORING_FORMULA } from "../common/formula";

export interface ScoredAttempt {
  id: string;
  raw: number;
  /** Savollar tartibida: to'g'ri = 1 */
  row: Response01[];
  /** Ustoz yoki yordamchi sinovi: ball oladi, lekin kalibrovka va namuna soniga kirmaydi (T-087) */
  staff?: boolean;
}

export interface MockScores {
  /** Rasch ishlatilgan bo'lsa topshirganlar soni, aks holda null (taxminiy) */
  raschN: number | null;
  /** Savol qiyinliklari (savollar tartibida); taxminiyda null */
  b: number[] | null;
  scaled: Map<string, number>;
}

/**
 * Kalibrlanmagan (dastlabki) ball (BR-M05): Milliy sertifikat shkalasida hamma savol teng og'irlikda;
 * boshqa shkalali shablonda xom ball ulushi × shkala.
 */
export function provisionalScaled(
  t: ExamTemplateInput,
  raw: number,
  correct: number,
  formula = SCORING_FORMULA,
): number {
  if (formula === LEGACY_FORMULA || t.scaleMax !== MILLIY_PRESET.scaleMax)
    return approxScaled(raw, examMaxRaw(t.sections), t.scaleMax);
  const row = Array.from({ length: examQuestionCount(t.sections) }, (_, i): Response01 =>
    i < correct ? 1 : 0,
  );
  return milliyScore(
    row,
    row.map(() => 1),
    t.scaleMax,
  );
}

/**
 * Yopilishdagi shkala balli (BR-M05): topshirganlar yetarli bo'lsa Rasch (savol qiyinligi og'irligi bilan
 * mutlaq ball, dastlabkisidan past bo'lmaydi), aks holda dastlabki ball
 */
export function scoreMock(
  t: ExamTemplateInput,
  attempts: ScoredAttempt[],
  formula = SCORING_FORMULA,
): MockScores {
  const sample = attempts.filter((a) => !a.staff);
  if (sample.length < RASCH_MIN_SAMPLE) {
    const scaled = attempts.map((a) => {
      const correct = a.row.filter((x) => x === 1).length;
      return [a.id, provisionalScaled(t, a.raw, correct, formula)] as const;
    });
    return { raschN: null, b: null, scaled: new Map(scaled) };
  }
  const b = calibrate(sample.map((a) => a.row));
  const w = difficultyWeights(b);
  const score = formula === LEGACY_FORMULA ? abilityScore : milliyScore;
  return {
    raschN: sample.length,
    b,
    scaled: new Map(attempts.map((a) => [a.id, score(a.row, w, t.scaleMax)])),
  };
}
