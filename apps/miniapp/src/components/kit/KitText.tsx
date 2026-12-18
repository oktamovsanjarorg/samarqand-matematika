import { Block } from "@samarqand/ui";
import { MathText } from "../MathText";

const SAMPLES = [
  "Kasr: $\\frac{3}{4} + \\frac{1}{6} = \\frac{11}{12}$",
  "Kvadrat tenglama: $ax^2 + bx + c = 0$, bu yerda $a \\ne 0$.",
  "$$x_{1,2} = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$",
  "Limit: $\\lim\\limits_{x \\to 0} \\frac{\\sin x}{x} = 1$",
  "Narx 5\\$ va xato formula: $\\frac{1}$",
];

/** Formulalar (KaTeX): matn ichida va alohida qatorda, xato formula buzilmaydi */
export function KitText() {
  return (
    <Block title="Formulalar">
      <div className="flex flex-col gap-2.5">
        {SAMPLES.map((s) => (
          <MathText key={s} text={s} />
        ))}
      </div>
    </Block>
  );
}
