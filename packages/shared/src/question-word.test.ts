import { describe, expect, it } from "vitest";
import { parseQuestionCsv } from "./question-csv";
import { parseWordMarkdown, wordToCsv } from "./question-word";

const MD = `Kasrlar mavzusi bo'yicha test

1. $\\frac{1}{2}+\\frac{1}{4}$ ni hisoblang.

A) $\\frac{3}{4}$ B) $\\frac{2}{6}$ C) 1 D) $\\frac{1}{8}$

Javob: A

2) Tenglamani yeching: $2x+3=7$

Javob: 2

Yechim: $2x=4$, demak $x=2$.

**3.** Isbotlang: $a^2+b^2\\ge 2ab$.

4. Qaysilari tub son?

A) 2

B) 4

C) 5

To'g'ri javob: A, C
`;

describe("Word importi (T-026)", () => {
  it("raqamli savollar, bir qatordagi va alohida variantlar, javob va yechim; sarlavha tashlanadi", () => {
    const d = parseWordMarkdown(MD);
    expect(d).toHaveLength(4);
    expect(d[0]).toMatchObject({
      text: ["$\\frac{1}{2}+\\frac{1}{4}$ ni hisoblang."],
      options: [
        ["a", "$\\frac{3}{4}$"],
        ["b", "$\\frac{2}{6}$"],
        ["c", "1"],
        ["d", "$\\frac{1}{8}$"],
      ],
      answer: "A",
    });
    expect(d[1]).toMatchObject({ answer: "2", solution: "$2x=4$, demak $x=2$." });
    expect(d[2]).toMatchObject({ text: ["Isbotlang: $a^2+b^2\\ge 2ab$."], answer: "", options: [] });
    expect(d[3]).toMatchObject({
      options: [
        ["a", "2"],
        ["b", "4"],
        ["c", "5"],
      ],
      answer: "A, C",
    });
  });

  it("CSV Excel importidan o'tadi: turlari aniqlanadi (bitta, son, yozma, bir nechta)", () => {
    const { csv, count } = wordToCsv(MD);
    expect(count).toBe(4);
    const r = parseQuestionCsv(csv);
    expect(r.errors).toEqual([]);
    expect(r.rows.map((x) => x.input.type)).toEqual(["SINGLE", "NUMERIC", "WRITTEN", "MULTIPLE"]);
  });

  it("matn ichidagi qavsli harf variant deb olinmaydi", () => {
    const d = parseWordMarkdown("1. f(x) funksiya a) holatda nima bo'ladi?\nJavob: 3");
    expect(d[0]?.options).toEqual([]);
    expect(d[0]?.text[0]).toContain("a) holatda");
  });
});
