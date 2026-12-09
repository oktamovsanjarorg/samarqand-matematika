/**
 * T-331: matematik klaviatura tugmalari va kursor joyiga LaTeX qo'yish (sof funksiyalar).
 * `#`: kursor shu yerga tushadi; belgilangan matn bo'lsa shu joyga qo'yiladi (masalan 1 ni belgilab kasr bosilsa \frac{1}{}).
 */
export interface MathKey {
  /** Tugmadagi yozuv (Unicode, KaTeX'siz tez chiziladi) */
  label: string;
  tex: string;
  /** Ekran o'quvchi va sichqoncha ustidagi izoh */
  title: string;
}

export interface MathKeyGroup {
  title: string;
  keys: MathKey[];
}

const k = (label: string, tex: string, title: string): MathKey => ({ label, tex, title });

export const MATH_KEY_GROUPS: MathKeyGroup[] = [
  {
    title: "Asosiy",
    keys: [
      k("a⁄b", "\\frac{#}{}", "Kasr"),
      k("x²", "^{2}#", "Kvadrat"),
      k("xⁿ", "^{#}", "Daraja"),
      k("x₁", "_{#}", "Indeks"),
      k("√", "\\sqrt{#}", "Kvadrat ildiz"),
      k("ⁿ√", "\\sqrt[#]{}", "n-darajali ildiz"),
      k("|x|", "\\left|#\\right|", "Modul"),
      k("( )", "\\left(#\\right)", "Qavs"),
      k("·", " \\cdot #", "Koʻpaytirish"),
      k("÷", " \\div #", "Boʻlish"),
      k("±", "\\pm #", "Plyus-minus"),
      k("°", "^{\\circ}#", "Gradus"),
    ],
  },
  {
    title: "Taqqoslash",
    keys: [
      k("≠", " \\ne #", "Teng emas"),
      k("≤", " \\le #", "Kichik yoki teng"),
      k("≥", " \\ge #", "Katta yoki teng"),
      k("≈", " \\approx #", "Taxminan teng"),
      k("⇒", " \\Rightarrow #", "Kelib chiqadi"),
      k("⇔", " \\Leftrightarrow #", "Teng kuchli"),
      k("→", " \\to #", "Intiladi"),
      k("∞", "\\infty#", "Cheksizlik"),
      k("{ sistema", "\\begin{cases} # \\\\  \\end{cases}", "Tenglamalar sistemasi"),
    ],
  },
  {
    title: "Funksiyalar",
    keys: [
      k("sin", "\\sin #", "Sinus"),
      k("cos", "\\cos #", "Kosinus"),
      k("tg", "\\tg #", "Tangens"),
      k("ctg", "\\ctg #", "Kotangens"),
      k("logₐ", "\\log_{#}", "Logarifm"),
      k("ln", "\\ln #", "Natural logarifm"),
      k("lim", "\\lim_{x \\to #}", "Limit"),
      k("∑", "\\sum_{#}^{}", "Yigʻindi"),
      k("∫", "\\int_{#}^{} \\, dx", "Integral"),
      k("f′", "'#", "Hosila"),
    ],
  },
  {
    title: "Geometriya va toʻplam",
    keys: [
      k("π", "\\pi #", "Pi"),
      k("α", "\\alpha #", "Alfa"),
      k("β", "\\beta #", "Beta"),
      k("Δ", "\\Delta #", "Delta, diskriminant"),
      k("∠", "\\angle #", "Burchak"),
      k("△", "\\triangle #", "Uchburchak"),
      k("∥", " \\parallel #", "Parallel"),
      k("⊥", " \\perp #", "Perpendikulyar"),
      k("AB⃗", "\\overrightarrow{#}", "Vektor"),
      k("∈", " \\in #", "Tegishli"),
      k("∪", " \\cup #", "Birlashma"),
      k("∩", " \\cap #", "Kesishma"),
      k("∅", "\\varnothing#", "Boʻsh toʻplam"),
      k("ℝ", "\\mathbb{R}#", "Haqiqiy sonlar"),
    ],
  },
];

/** Kursor `$...$` yoki `$$...$$` ichidami (`\$` hisobga olinmaydi) */
export function insideMath(text: string, pos: number): boolean {
  let inline = false;
  let display = false;
  for (let i = 0; i < pos; i++) {
    if (text[i] === "\\") {
      i++;
      continue;
    }
    if (text[i] !== "$") continue;
    if (text[i + 1] === "$" && i + 1 < pos && !inline) {
      display = !display;
      i++;
    } else if (!display) inline = !inline;
  }
  return inline || display;
}

export interface Insertion {
  value: string;
  caret: number;
}

/**
 * Tugma bosilganda yangi matn va kursor o'rni.
 * wrap: matnli maydon (Markdown + LaTeX) — formula tashqarisida bo'lsa `$...$` ga o'raladi.
 */
export function insertTex(
  text: string,
  sel: { start: number; end: number },
  tex: string,
  wrap: boolean,
): Insertion {
  const picked = text.slice(sel.start, sel.end);
  const marker = tex.indexOf("#");
  const body = tex.replace("#", picked).replaceAll("#", "");
  const caretInBody = marker < 0 ? body.length : marker + picked.length;
  const open = wrap && !insideMath(text, sel.start) ? "$" : "";
  const snippet = `${open}${body}${open}`;
  return {
    value: text.slice(0, sel.start) + snippet + text.slice(sel.end),
    caret: sel.start + open.length + caretInBody,
  };
}
