import { describe, expect, it } from "vitest";
import { NAME_MATCH_MIN, nameSimilarity, nameWord, similarNames } from "./name-match";

const similar = (a: string, b: string) => nameSimilarity(a, b) >= NAME_MATCH_MIN;

describe("BR-S10: ism o'xshashligi (T-221)", () => {
  it("kirill, apostrof turlari, x/h, q/k, kh, dj va ikki harf bir shaklga keladi", () => {
    expect(nameWord("Gʻulom")).toBe(nameWord("G'ulom"));
    expect(nameWord("Ғулом")).toBe("gulom");
    expect(nameWord("Xurshid")).toBe(nameWord("Khurshid"));
    expect(nameWord("Hurshid")).toBe("hurshid");
    expect(nameWord("Qodirov")).toBe(nameWord("Кодиров"));
    expect(nameWord("Djamshid")).toBe("jamshid");
    expect(nameWord("Muhammad")).toBe(nameWord("Muxamad"));
    expect(nameWord("Aliyev")).toBe(nameWord("Алиев"));
    expect(nameWord("Yergashev")).toBe(nameWord("Эргашев"));
  });

  it("aynan bir xil ism va so'z tartibi almashgani to'liq mos", () => {
    expect(nameSimilarity("Ali Valiyev", "Ali Valiyev")).toBe(1);
    expect(nameSimilarity("Valiyev Ali", "ali  VALIYEV")).toBe(1);
    expect(nameSimilarity("Ali Valiyev Akmal oʻgʻli", "Valiyev Ali")).toBe(1);
  });

  it("aynan bo'lmasa ham o'xshash yozilishlar taklif qilinadi", () => {
    expect(similar("Oʻtkir Aliyev", "Utkir Aliev")).toBe(true);
    expect(similar("Ўткир Алиев", "O'tkir Aliyev")).toBe(true);
    expect(similar("Shaxzod Raximov", "Shahzod Rahimov")).toBe(true);
    expect(similar("Shakhzod Rakhimov", "Shahzod Rahimov")).toBe(true);
    expect(similar("Alisher Usmanov", "Alisher Usmonov")).toBe(true);
    expect(similar("Dilnoza Karimova", "Dilnoza Karimov")).toBe(true);
    expect(similar("Sardor Toshpulatov", "Sardorbek Toshpoʻlatov")).toBe(true);
    expect(similar("Muhammadali Ergashev", "Muhammad Ali Yergashev")).toBe(true);
  });

  it("boshqa odam taklif qilinmaydi", () => {
    expect(similar("Ali Karimov", "Ali Valiyev")).toBe(false);
    expect(similar("Aziz Karimov", "Jasur Karimov")).toBe(false);
    expect(similar("Nodira Yusupova", "Malika Rahimova")).toBe(false);
    // Bir so'zli ism (familiyasiz) hech kimga taqqoslanmaydi
    expect(nameSimilarity("Ali", "Ali Valiyev")).toBe(0);
  });

  it("eng o'xshashi birinchi, pastlari va ortig'i tashlanadi", () => {
    const pool = [
      { id: "a", fullName: "Ali Karimov" },
      { id: "b", fullName: "Vali Aliyeva" },
      { id: "c", fullName: "Aliyev Vali" },
    ];
    expect(similarNames("Vali Aliyev", pool).map((p) => p.id)).toEqual(["c", "b"]);
    expect(similarNames("Vali Aliyev", pool, 1).map((p) => p.id)).toEqual(["c"]);
    expect(similarNames("Botir Sobirov", pool)).toEqual([]);
  });
});
