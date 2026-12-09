import { expressionsEqual, numbersEqual } from "@samarqand/math";
import {
  normalizeChoice,
  type QuickExpected,
  type QuickGrade,
  type QuickKey,
  type QuickSection,
  type QuickState,
} from "@samarqand/shared";

/** So'z javob: katta-kichik harf, ortiqcha bo'shliq, apostrof turlari va oxiridagi tinish farq qilmaydi */
export function normalizeText(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ʻʼ'`´‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.,!?;]+$/, "");
}

type Answered = Exclude<QuickExpected, { t: "void" }>;

function matches(expected: Answered, a: string): boolean {
  switch (expected.t) {
    case "choice": {
      const c = normalizeChoice(a);
      return !!c && expected.v.includes(c);
    }
    case "numeric":
      return numbersEqual(a, expected.v, expected.tol);
    case "expression":
      return expressionsEqual(a, expected.v) === true;
    case "text":
      return expected.v.some((v) => normalizeText(v) === normalizeText(a));
  }
}

/** Bitta savol (T-333, BR-QT02): sof, vaqtga va tasodifga bog'liq emas */
export function gradeOne(expected: QuickExpected, answer: string | null | undefined): QuickState {
  if (expected.t === "void") return "void";
  const a = (answer ?? "").trim();
  if (!a) return "blank";
  return matches(expected, a) ? "correct" : "wrong";
}

const round = (x: number) => Math.round(x * 100) / 100;

/**
 * Butun test: bo'limlar bo'yicha ball. Kalitda yo'q savol bekor qilingan deb olinadi (nashrdan oldin
 * hamma kalit to'ldiriladi, shu sabab bu faqat himoya). void: hammaga to'liq ball (BR-QT04).
 */
export function gradeQuick(
  sections: QuickSection[],
  key: QuickKey,
  answers: Record<string, string | null | undefined>,
): QuickGrade {
  const states: QuickState[] = [];
  const out: QuickGrade = {
    states,
    correct: 0,
    wrong: 0,
    blank: 0,
    score: 0,
    maxScore: 0,
    percent: 0,
    sections: [],
  };
  for (const s of sections) {
    const sec = { title: s.title, correct: 0, total: s.to - s.from + 1, score: 0, max: 0 };
    for (let q = s.from; q <= s.to; q++) {
      const st = gradeOne(key[q - 1] ?? { t: "void" }, answers[String(q)]);
      states.push(st);
      sec.max += s.points;
      if (st === "correct" || st === "void") sec.score += s.points;
      if (st === "correct") sec.correct++;
      if (st === "correct" || st === "wrong" || st === "blank") out[st]++;
    }
    out.sections.push({ ...sec, score: round(sec.score), max: round(sec.max) });
    out.score += sec.score;
    out.maxScore += sec.max;
  }
  out.score = round(out.score);
  out.maxScore = round(out.maxScore);
  out.percent = out.maxScore ? Math.round((out.score / out.maxScore) * 100) : 0;
  return out;
}
