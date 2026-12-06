import { toCsv, type CsvCell } from "./csv";

/**
 * Word'dan savol import (T-026). Server .docx ni pandoc bilan markdown ga aylantiradi (Word formulalari LaTeX
 * bo'ladi: $...$), keyin shu yerda savollarga bo'linadi va Excel importi (T-100) CSV ko'rinishiga o'tadi:
 * tekshirish, oldindan ko'rish va saqlash bir xil.
 *
 * Fayl ko'rinishi: har savol raqam bilan boshlanadi ("1." yoki "1)"), variantlar "A)" ... "H)" (bir qatorda
 * bir nechtasi ham bo'ladi), javob "Javob: B" qatorida, yechim "Yechim: ..." qatorida (ixtiyoriy).
 */
export const WORD_MAX_BYTES = 5_000_000;

/** Word fayli xom bayt bo'lib keladi (multipart'siz), dryRun so'rov parametrida */
export const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

interface Draft {
  text: string[];
  options: [string, string][];
  answer: string;
  solution: string;
}

const START = /^\s*(?:\*\*)?\d{1,3}\s*[.)](?:\*\*)?\s+(.*)$/;
const OPTION = /(?:^|\s)\(?([A-Ha-h])\)\s*/g;
const ANSWER = /^\s*(?:\*\*)?(?:to[ʻʼ'’`]?g[ʻʼ'’`]?ri\s+)?javob(?:i)?(?:\*\*)?\s*[:\-–]\s*(.*)$/i;
const SOLUTION = /^\s*(?:\*\*)?yechim(?:i)?(?:\*\*)?\s*[:\-–]\s*(.*)$/i;

/** "A) 2 B) 3 C) 5" → [["a","2"],["b","3"],["c","5"]]; variant bo'lmasa null */
function splitOptions(line: string): [string, string][] | null {
  const marks = [...line.matchAll(OPTION)];
  if (!marks.length || ((marks[0]?.index ?? 1) > 0 && line.slice(0, marks[0]?.index).trim())) return null;
  return marks.map((m, i) => {
    const from = (m.index ?? 0) + m[0].length;
    const to = marks[i + 1]?.index ?? line.length;
    return [(m[1] ?? "").toLowerCase(), line.slice(from, to).trim()];
  });
}

/** pandoc qoldiqlari: qochirilgan belgilar, qatorni bo'luvchi "\" */
const clean = (s: string) =>
  s
    .replace(/\\([\\`*_{}[\]()#+\-.!>])/g, "$1")
    .replace(/\\$/, "")
    .trim();

function addLine(d: Draft, line: string): void {
  const answer = ANSWER.exec(line);
  if (answer) {
    d.answer = clean(answer[1] ?? "").replace(/[.)]$/, "");
    return;
  }
  const solution = SOLUTION.exec(line);
  if (solution) {
    d.solution = clean(solution[1] ?? "");
    return;
  }
  const options = splitOptions(line);
  if (options) d.options.push(...options.map(([k, v]) => [k, clean(v)] as [string, string]));
  else if (d.solution) d.solution += `\n${clean(line)}`;
  else if (!d.options.length) d.text.push(clean(line));
}

/** Markdown (pandoc chiqishi) → savollar; raqamli qatordan oldingi matn (sarlavha) tashlanadi */
export function parseWordMarkdown(md: string): Draft[] {
  const out: Draft[] = [];
  let cur: Draft | null = null;
  for (const raw of md.split(/\r?\n/)) {
    if (!raw.trim() || /^(!\[|<!--)/.test(raw.trim())) continue;
    const start = START.exec(raw);
    if (start) {
      cur = { text: [], options: [], answer: "", solution: "" };
      out.push(cur);
      addLine(cur, start[1] ?? "");
    } else if (cur) addLine(cur, raw);
  }
  return out;
}

/** Excel importi (T-100) kutadigan CSV: Savol · A..H · Javob · Yechim */
export function wordToCsv(md: string): { csv: string; count: number } {
  const drafts = parseWordMarkdown(md);
  const letters = [...new Set(drafts.flatMap((d) => d.options.map(([k]) => k)))].sort();
  const head: CsvCell[] = ["Savol", ...letters.map((l) => l.toUpperCase()), "Javob", "Yechim"];
  const rows: CsvCell[][] = drafts.map((d) => {
    const opts = new Map(d.options);
    return [d.text.join("\n"), ...letters.map((l) => opts.get(l) ?? ""), d.answer, d.solution];
  });
  return { csv: toCsv([head, ...rows]), count: drafts.length };
}
