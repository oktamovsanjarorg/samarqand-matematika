import { describe, expect, it } from "vitest";
import { sectionsError } from "./quick";
import { bankItem, buildBankTest, quickFromBankInput, type BankSource } from "./quick-bank";

const opts = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `o${i}`, text: `$${i}$` }));
const single = (id: string, n = 4, right = "o1"): BankSource => ({
  id,
  type: "SINGLE",
  text: `$${id}$?`,
  content: { options: opts(n) },
  answer: { optionId: right },
});
const value = (id: string, type: "NUMERIC" | "EXPRESSION", answer: object): BankSource => ({
  id,
  type,
  text: "?",
  content: {},
  answer,
});

describe("T-343 bank savoli → tez test savoli", () => {
  it("variantli: to'g'ri variant o'rni harfga aylanadi, variant matnlari tartib bilan", () => {
    const it1 = bankItem(single("q1", 5, "o2"));
    expect(it1?.expected).toEqual({ t: "choice", v: ["c"] });
    expect(it1?.question).toEqual({ id: "q1", text: "$q1$?", options: ["$0$", "$1$", "$2$", "$3$", "$4$"] });
    expect(it1?.options).toBe(5);
  });

  it("son va ifoda: kalitga qiymat va chetlanish o'tadi", () => {
    expect(bankItem(value("n", "NUMERIC", { value: "3/4", tolerance: "0,01" }))?.expected).toEqual({
      t: "numeric",
      v: "3/4",
      tol: "0,01",
    });
    expect(bankItem(value("e", "EXPRESSION", { value: "2(x+1)" }))?.expected).toEqual({
      t: "expression",
      v: "2(x+1)",
    });
  });

  it("tekshirib bo'lmaydigani olinmaydi: ko'p variant, 6 dan ortiq variant, ustoz baholaydigan ifoda, yozma", () => {
    expect(bankItem(single("q", 7))).toBeNull();
    expect(bankItem(single("q", 4, "zz"))).toBeNull();
    expect(bankItem(value("e", "EXPRESSION", { value: "x", manual: true }))).toBeNull();
    expect(bankItem({ ...single("m"), type: "MULTIPLE", answer: { optionIds: ["o1"] } })).toBeNull();
    expect(bankItem({ id: "w", type: "WRITTEN", text: "?", content: {}, answer: null })).toBeNull();
  });
});

describe("T-343 bankdan test yig'ish", () => {
  const items = [
    value("e1", "EXPRESSION", { value: "x+1" }),
    single("a1"),
    value("n1", "NUMERIC", { value: "4" }),
    single("b1", 5),
    single("a2"),
  ].map((s) => bankItem(s));
  const built = () => buildBankTest(items.filter((x) => x !== null));

  it("tartib: variantlilar (variant soni bo'yicha), son, ifoda; bo'limlar 1..N ni qoplaydi", () => {
    const t = built();
    expect(t.bank.map((q) => q.id)).toEqual(["a1", "a2", "b1", "n1", "e1"]);
    expect(t.sections.map((s) => [s.from, s.to, s.type, s.options])).toEqual([
      [1, 2, "choice", 4],
      [3, 3, "choice", 5],
      [4, 4, "numeric", 4],
      [5, 5, "expression", 4],
    ]);
    expect(sectionsError(t.sections, t.questionCount)).toBeNull();
    expect(t.key).toHaveLength(5);
    expect(t.key[3]).toEqual({ t: "numeric", v: "4" });
  });

  it("BR-QT01: o'quvchiga ketadigan nusxada to'g'ri javob yo'q", () => {
    const t = built();
    expect(JSON.stringify(t.bank)).not.toContain("optionId");
    expect(Object.keys(t.bank[0] ?? {})).toEqual(["id", "text", "options"]);
  });

  it("forma: mavzu va son majburiy, qiyinlik ixtiyoriy", () => {
    expect(quickFromBankInput.safeParse({ title: "Test", topicIds: [], count: 10 }).success).toBe(false);
    expect(quickFromBankInput.parse({ title: "Test", topicIds: ["t1"], count: 10 }).difficulty).toBeNull();
    expect(quickFromBankInput.safeParse({ title: "Test", topicIds: ["t1"], count: 101 }).success).toBe(false);
  });
});
