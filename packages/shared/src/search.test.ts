import { describe, expect, it } from "vitest";
import { parseSearch } from "./search";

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
