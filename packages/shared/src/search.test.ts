import { describe, expect, it } from "vitest";
import { matchesSearch, parseSearch } from "./search";

describe("o'quvchi qidiruvi (T-246)", () => {
  it("raqam bo'lsa telefon, bo'sh joy va belgilarsiz", () => {
    expect(parseSearch(" +998 (90) 123-45 ")).toEqual({ kind: "phone", digits: "9989012345" });
    expect(parseSearch("  ")).toBeNull();
  });

  it("so'zlarga bo'linadi; apostrofli so'z har xil yozilishda", () => {
    const q = parseSearch("Karimov  G'ulom");
    expect(q).toMatchObject({ kind: "words" });
    if (q?.kind !== "words") return;
    expect(q.words[0]).toEqual(["Karimov"]);
    expect(q.words[1]).toEqual(expect.arrayContaining(["Gʻulom", "G'ulom", "G‘ulom", "G’ulom"]));
    expect(parseSearch("a b c d e f g")).toMatchObject({ words: { length: 5 } });
  });
});

describe("T-301: roʻyxatni brauzerda qidirish", () => {
  const row = ["Karimov Aziz", "Gʻulomova Lola", "+998901234567"];
  it("soʻzlar tartibi va katta-kichik harf farq qilmaydi; har soʻz biror maydonda", () => {
    expect(matchesSearch(row, "aziz karimov")).toBe(true);
    expect(matchesSearch(row, "aziz lola")).toBe(true);
    expect(matchesSearch(row, "aziz vali")).toBe(false);
  });
  it("apostrof yozilishi farq qilmaydi; raqam telefon boʻyicha; boʻsh soʻrov hammasi", () => {
    expect(matchesSearch(row, "g'ulomova")).toBe(true);
    expect(matchesSearch(row, "90 123")).toBe(true);
    expect(matchesSearch(row, "93 000")).toBe(false);
    expect(matchesSearch(row, "  ")).toBe(true);
    expect(matchesSearch([null, undefined], "aziz")).toBe(false);
  });
});
