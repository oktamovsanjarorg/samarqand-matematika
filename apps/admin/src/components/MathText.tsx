import { renderMathText, renderRichText } from "@samarqand/math";
import "katex/dist/katex.min.css";
import { useMemo } from "react";

/** `$...$` va `$$...$$` formulalarni KaTeX bilan chizadi. Formuladan tashqari matn escape qilinadi */
export function MathText({
  text,
  className = "",
  rich = false,
}: {
  text: string;
  className?: string;
  rich?: boolean;
}) {
  const html = useMemo(() => (rich ? renderRichText(text) : renderMathText(text)), [text, rich]);
  return (
    <div
      className={`math-text whitespace-pre-wrap ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
