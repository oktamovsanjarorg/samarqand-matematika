import { escapeHtml, renderFormula } from "./render";
import { splitMath } from "./segments";

/** Matnda uchramaydigan belgi: formulalar o'rnini band qilib turadi */
const MARK = "\uE000";

/** Model ba'zan $ o'rniga \\( \\) va \\[ \\] yozadi */
const dollars = (s: string) => s.replace(/\\[()]/g, () => "$").replace(/\\[[\]]/g, () => "$$");

/** Bir qator: sarlavha va ro'yxat belgisi. Matn allaqachon escape qilingan */
function line(s: string): string {
  const heading = /^#{1,6}\s+(.+)$/.exec(s);
  if (heading?.[1]) return `<strong>${heading[1].replaceAll("**", "")}</strong>`;
  return s.replace(/^(\s*)[-*]\s+/, "$1• ").replace(/\*\*(?=\S)(.+?)\*\*/g, "<strong>$1</strong>");
}

/**
 * AI javobi (T-354): `renderMathText` kabi, ustiga oddiy Markdown: **qalin**, "- ro'yxat", "# sarlavha".
 * Xavfsiz: avval matn escape qilinadi, keyin faqat <strong> qo'shiladi; formulalar ichiga tegilmaydi.
 */
export function renderRichText(text: string): string {
  const formulas: string[] = [];
  const flat = splitMath(dollars(text.replaceAll(MARK, "")))
    .map((s) => {
      if (s.kind === "text") return escapeHtml(s.value);
      formulas.push(renderFormula(s.value, s.kind === "display"));
      return MARK;
    })
    .join("");
  let i = 0;
  return flat
    .split("\n")
    .map(line)
    .join("\n")
    .replaceAll(MARK, () => formulas[i++] ?? "");
}
