import { describe, expect, it } from "vitest";
import { normalizeChoice, parseChoiceKey, rangeText } from "./quick-key";
import { quickTestInput, sectionsError } from "./quick";

const letters = (t: string, n: number, o = 4) => parseChoiceKey(t, n, o).letters.join("");

describe("T-332 kalit parser (BR-QT06)", () => {
  it.each([
    ["abcd", "abcd"],
    ["a b c d", "abcd"],
    ["A,B,C,D", "abcd"],
    ["1-a, 2-b, 3-c, 4-d", "abcd"],
    ["1a 2b 3c 4d", "abcd"],
    ["1) A\n2) B\n3) C\n4) D", "abcd"],
    ["а б в г", "abcd"],
    ["1234", "abcd"],
    ["4-d, 1-a, 3-c, 2-b", "abcd"],
  ])("%s → %s", (text, want) => {
    expect(letters(text, 4)).toBe(want);
    expect(parseChoiceKey(text, 4).errors).toEqual([]);
  });

  it("kirill «в» — uchinchi harf, c", () => {
    expect(letters("вввв", 4)).toBe("cccc");
  });

  it("yetishmagan savollar aniq aytiladi", () => {
    const r = parseChoiceKey("abcdabcdab", 12);
    expect(r.errors).toEqual(["11, 12-savol javobi yoʻq"]);
    expect(r.letters[10]).toBeNull();
  });

  it("ortiqcha javob va chegaradan tashqari harf", () => {
    expect(parseChoiceKey("abcde", 4).errors[0]).toBe("Kalitda 5 ta javob bor, savollar soni 4 ta");
    const r = parseChoiceKey("abce", 4, 4);
    expect(r.errors).toContain("4-savolda variantlar sonidan tashqari harf (a–d)");
    expect(r.letters[3]).toBeNull();
    expect(parseChoiceKey("abce", 4, 5).errors).toEqual([]);
  });

  it("raqamlangan rejimda tushib qolgan raqam bo'sh qoladi", () => {
    const r = parseChoiceKey("1-a 2-b 4-d", 4);
    expect(r.letters).toEqual(["a", "b", null, "d"]);
    expect(r.errors).toEqual(["3-savol javobi yoʻq"]);
  });

  it("bo'sh kalitda xato yo'q (hali yozilmagan)", () => {
    expect(parseChoiceKey("", 3)).toEqual({ letters: [null, null, null], errors: [] });
  });

  it("o'quvchi javobi normallashadi", () => {
    expect(["B", "б", "2", "-", "", "ab"].map(normalizeChoice)).toEqual(["b", "b", "b", null, null, null]);
  });

  it("raqamlar ro'yxati qisqa yoziladi", () => {
    expect(rangeText([1, 2, 3, 5, 7, 8])).toBe("1–3, 5, 7, 8");
  });
});

describe("T-332 bo'limlar", () => {
  const s = (from: number, to: number) => ({
    title: "",
    from,
    to,
    type: "choice" as const,
    options: 4,
    points: 1,
  });

  it("1..N bo'shliqsiz qoplanadi", () => {
    expect(sectionsError([s(1, 30), s(31, 35)], 35)).toBeNull();
    expect(sectionsError([s(1, 30), s(32, 35)], 35)).toBe("31-savol boʻlimga kirmagan");
    expect(sectionsError([s(1, 30)], 35)).toBe("Boʻlimlar 30 ta savolni qoplaydi, savollar soni 35 ta");
  });

  it("forma: standart siyosatlar va vaqt tartibi", () => {
    const ok = quickTestInput.parse({ title: "Sinov 1", questionCount: 10, sections: [s(1, 10)] });
    expect(ok).toMatchObject({
      showResult: "NOW",
      showAnswers: "AFTER_CLOSE",
      durationMin: null,
      groupIds: [],
    });
    const bad = quickTestInput.safeParse({
      title: "Sinov",
      questionCount: 10,
      sections: [s(1, 10)],
      opensAt: "2026-12-10T10:00:00+05:00",
      closesAt: "2026-12-10T09:00:00+05:00",
    });
    expect(bad.success).toBe(false);
  });
});
