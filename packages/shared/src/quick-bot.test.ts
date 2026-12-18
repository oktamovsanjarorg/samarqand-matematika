import { describe, expect, it } from "vitest";
import type { QuickSection } from "./quick";
import { botKeyFor, keyAnswerCount, looksLikeKey, quickAttachBody, quickTargetsBody } from "./quick-bot";

const choice = (from: number, to: number, options = 4): QuickSection => ({
  title: "",
  from,
  to,
  type: "choice",
  options,
  points: 1,
});
const empty = (n: number) => Array.from({ length: n }, () => null);

describe("T-342 kalitga o'xshash matn", () => {
  it.each([
    "abcdabcd",
    "a b c d a",
    "1-a, 2-b, 3-c, 4-d, 5-a",
    "А Б В Г Д",
    "ABCDA\nBCDAB",
    "1) a 2) b 3) c 4) d 5) a",
  ])("%s — kalit", (t) => expect(looksLikeKey(t)).toBe(true));
  it.each(["salom", "abba", "Assalomu alaykum ustoz", "998901234567", "/start", "abcd?", "12345678"])(
    "%s — kalit emas",
    (t) => expect(looksLikeKey(t)).toBe(false),
  );
  it("javoblar soni", () => {
    expect(keyAnswerCount("1-a 2-b 3-c")).toBe(3);
    expect(keyAnswerCount("abcd abcd")).toBe(8);
  });
});

describe("T-342 botdan kelgan kalit (BR-QT06)", () => {
  it("variantli test: harflar kalitga aylanadi", () => {
    const r = botKeyFor("abcda", { questionCount: 5, sections: [choice(1, 5)], prev: empty(5) });
    expect(r.errors).toEqual([]);
    expect(r.key?.map((k) => (k?.t === "choice" ? k.v[0] : null))).toEqual(["a", "b", "c", "d", "a"]);
  });

  it("BR-QT06: soni mos kelmasa saqlanmaydi, yetishmaganlar aytiladi", () => {
    const r = botKeyFor("abc", { questionCount: 5, sections: [choice(1, 5)], prev: empty(5) });
    expect(r.key).toBeNull();
    expect(r.errors).toEqual(["4, 5-savol javobi yoʻq"]);
    expect(
      botKeyFor("abcdab", { questionCount: 5, sections: [choice(1, 5)], prev: empty(5) }).key,
    ).toBeNull();
  });

  it("bo'lim variantlaridan tashqari harf", () => {
    const sections = [choice(1, 2, 4), choice(3, 4, 5)];
    expect(botKeyFor("abee", { questionCount: 4, sections, prev: empty(4) }).errors).toEqual([]);
    expect(botKeyFor("aeee", { questionCount: 4, sections, prev: empty(4) }).errors).toEqual([
      "2-savolda variantlar sonidan tashqari harf",
    ]);
  });

  it("BR-QT04: bekor qilingan savol bekorligicha qoladi", () => {
    const prev = [null, { t: "void" as const }, null];
    const r = botKeyFor("abc", { questionCount: 3, sections: [choice(1, 3)], prev });
    expect(r.key?.[1]).toEqual({ t: "void" });
    expect(r.key?.[2]).toEqual({ t: "choice", v: ["c"] });
  });

  it("son yoki ifoda bo'limi bor testga botdan kalit yozilmaydi", () => {
    const sections: QuickSection[] = [choice(1, 3), { ...choice(4, 5), type: "numeric" }];
    const r = botKeyFor("abcab", { questionCount: 5, sections, prev: empty(5) });
    expect(r.key).toBeNull();
    expect(r.errors[0]).toMatch(/panelda/);
  });

  it("so'rov: kalit yoki rasmlar, bittasi", () => {
    const from = { id: 1, first_name: "U" };
    expect(quickAttachBody.safeParse({ from, testId: "t", key: "abcd" }).success).toBe(true);
    expect(quickAttachBody.safeParse({ from, testId: "t", fileIds: ["f"] }).success).toBe(true);
    expect(quickAttachBody.safeParse({ from, testId: "t" }).success).toBe(false);
    expect(quickAttachBody.safeParse({ from, testId: "t", key: "a", fileIds: ["f"] }).success).toBe(false);
  });
});

describe("T-342 mos testlar so'rovi", () => {
  const from = { id: 1, first_name: "U" };
  it("kalitda javoblar soni shart (kamida 5), rasmda yo'q", () => {
    expect(quickTargetsBody.safeParse({ from, kind: "key", answers: 30 }).success).toBe(true);
    expect(quickTargetsBody.safeParse({ from, kind: "key" }).success).toBe(false);
    expect(quickTargetsBody.safeParse({ from, kind: "key", answers: 3 }).success).toBe(false);
    expect(quickTargetsBody.safeParse({ from, kind: "pages" }).success).toBe(true);
    expect(quickTargetsBody.safeParse({ from }).success).toBe(false);
  });
});
