import {
  formatQuestionList,
  sectionScores,
  type AdminOfflineTestDetail,
  type CsvCell,
} from "@samarqand/shared";

const round = (x: number) => Math.round(x * 10) / 10;
export const fmt = (x: number) => String(round(x)).replace(".", ",");

/** Foiz rangi chegaralari: ≥80 yashil, ≥50 sariq, undan past qizil */
export const GOOD = 80;
export const OK = 50;

export interface ReportCard {
  label: string;
  value: string;
  sub: string;
}

export interface ReportRow {
  cells: string[];
  rank: number;
  percent: number;
}

/** PDF hisoboti: tepa blok, xulosa kartalari, jadval (bo'sh ustunlarsiz), izoh */
export interface OfflineReport {
  title: string;
  meta: string[];
  cards: ReportCard[];
  head: string[];
  /** Bo'limlar ustunlari bir guruh sarlavha ostida: [boshlanishi, soni] */
  group: { label: string; from: number; count: number } | null;
  /** Foiz ustuni indeksi (rang berish uchun) */
  percentCol: number;
  /** № ustuni indeksi */
  rankCol: number;
  rows: ReportRow[];
  legend: { term: string; text: string }[];
}

/** Hamma katagi bo'sh ustunlarni olib tashlaydi (sarlavha qatori hisobga olinmaydi) */
export function dropEmptyColumns(rows: CsvCell[][]): CsvCell[][] {
  const [head = [], ...body] = rows;
  const keep = head.map(
    (_, i) => body.length === 0 || body.some((r) => r[i] !== null && r[i] !== "" && r[i] !== undefined),
  );
  return rows.map((r) => r.filter((_, i) => keep[i]));
}

const gradeShown = (t: AdminOfflineTestDetail) => t.rows.some((r) => r.grade);
/** Oddiy hisobda ball = to'g'ri soni: alohida ustun kerak emas */
const ballShown = (t: AdminOfflineTestDetail) => t.rows.some((r) => r.score !== r.correct);

function cardsOf(t: AdminOfflineTestDetail, plain: boolean): ReportCard[] {
  const n = t.rows.length;
  const top = t.rows.reduce((m, r) => Math.max(m, r.score), 0);
  const good = t.rows.filter((r) => r.percent >= GOOD).length;
  const of = plain ? t.questionCount : t.scaleMax;
  return [
    { label: plain ? "Oʻrtacha toʻgʻri" : "Oʻrtacha ball", value: fmt(t.avgScore ?? 0), sub: `${of} dan` },
    { label: "Oʻrtacha foiz", value: `${fmt(t.avgPercent ?? 0)}%`, sub: `${n} ta qatnashchi` },
    { label: plain ? "Eng yuqori toʻgʻri" : "Eng yuqori ball", value: fmt(top), sub: `${of} dan` },
    {
      label: `${GOOD}% va undan yuqori`,
      value: `${good} ta`,
      sub: n ? `${Math.round((good / n) * 100)}% qatnashchi` : "",
    },
  ];
}

function legendOf(t: AdminOfflineTestDetail, cols: { ball: boolean; grade: boolean }) {
  const plain = t.scoring === "PLAIN";
  const q = t.questionCount;
  const out = [
    {
      term: "№",
      text: "Oʻrin: ball boʻyicha. Bir xil ball — bir xil oʻrin (masalan 1, 2, 2, 4). Birinchi uchta oʻrin rangli.",
    },
    {
      term: "Toʻgʻri / Xato / Boʻsh",
      text: `Savollar soni (jami ${q} ta). Boʻsh — javob belgilanmagan savol.`,
    },
    {
      term: "Foiz",
      text: `Toʻgʻri javoblar / jami savollar (${q}) × 100. Rang: yashil ${GOOD}% va yuqori, sariq ${OK}–${GOOD - 1}%, qizil ${OK}% dan past.`,
    },
  ];
  if (cols.ball)
    out.push({
      term: "Ball",
      text: `Savol qiyinligi hisobga olingan ball (${t.scaleMax} dan): qiyin savolni yechgan koʻproq ball oladi${t.rasch.calibrated ? "" : "; qatnashchi kam boʻlgani uchun hamma savol teng hisoblangan"}.`,
    });
  else
    out.push({
      term: "Ball",
      text: "Oddiy hisob: har toʻgʻri javob 1 ball, shuning uchun alohida ustun yoʻq (ball = Toʻgʻri).",
    });
  if (cols.grade)
    out.push({
      term: "Daraja",
      text: "Ballga qarab beriladigan daraja (imtihon shablonidagi chegaralar boʻyicha).",
    });
  else
    out.push({
      term: "Daraja",
      text: plain
        ? "Ustun yashirilgan: oddiy hisobda daraja berilmaydi."
        : "Ustun yashirilgan: bu testda hech kimga daraja berilmagan.",
    });
  if (t.sections.length)
    out.push({
      term: "Boʻlimlar",
      text: "Toʻgʻri/jami: oʻsha boʻlimdagi savollardan nechtasi toʻgʻri (masalan 2/3).",
    });
  for (const s of t.sections) {
    const moslash = /moslash/i.test(s.title)
      ? " Moslashtirish savoli faqat barcha juftlar toʻgʻri boʻlsagina toʻgʻri sanaladi (BR-M03)."
      : "";
    out.push({
      term: s.title,
      text: `${formatQuestionList(s.questions)}-savollar (${s.questions.length} ta).${moslash}`,
    });
  }
  return out;
}

export function offlineReport(t: AdminOfflineTestDetail): OfflineReport {
  const plain = t.scoring === "PLAIN";
  const w = t.rasch.items.map((i) => i.w);
  const cols = { ball: ballShown(t), grade: gradeShown(t) };
  const head = ["№", "Ism", "Toʻgʻri", "Xato", "Boʻsh", "Foiz"];
  if (cols.ball) head.push("Ball");
  if (cols.grade) head.push("Daraja");
  const from = head.length;
  head.push(...t.sections.map((s) => s.title));
  const rows = t.rows.map((r) => {
    const cells = [
      String(r.rank),
      r.userName ?? r.name,
      `${r.correct}`,
      `${r.wrong}`,
      `${r.blank}`,
      `${fmt(r.percent)}%`,
    ];
    if (cols.ball) cells.push(fmt(r.score));
    if (cols.grade) cells.push(r.grade ?? "—");
    cells.push(...sectionScores(t.sections, r.answers, r.score, w).map((s) => `${s.correct}/${s.max}`));
    return { cells, rank: r.rank, percent: r.percent };
  });
  const n = t.rows.length;
  return {
    title: t.title,
    meta: [
      t.date.split("-").reverse().join("."),
      t.groupName,
      `${t.questionCount} ta savol`,
      `${n} ta qatnashchi`,
    ].filter((x): x is string => !!x),
    cards: cardsOf(t, plain),
    head,
    group: t.sections.length ? { label: "Boʻlimlar: toʻgʻri / jami", from, count: t.sections.length } : null,
    percentCol: 5,
    rankCol: 0,
    rows,
    legend: legendOf(t, cols),
  };
}

/** Excel tagiga yoziladigan izoh matni */
export const legendLines = (r: OfflineReport) => r.legend.map((l) => `${l.term}: ${l.text}`);
