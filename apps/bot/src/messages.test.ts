import { describe, expect, it } from "vitest";
import { fallbackMessage, parentConfirmMessage, startMessage } from "./messages";

describe("startMessage", () => {
  it("ism va brend bilan salomlashadi, Mini App tugmasi bor", () => {
    const m = startMessage({ firstName: "Ali", brand: "SMM", miniappUrl: "https://x.uz" });
    expect(m.text).toContain("Ali");
    expect(m.text).toContain("SMM");
    expect(JSON.stringify(m.keyboard.inline_keyboard)).toContain("https://x.uz");
  });
});

describe("fallbackMessage (T-129)", () => {
  it("bot xabarni o'qimasligini aytadi va ilovaga yo'naltiradi", () => {
    const m = fallbackMessage("https://x.uz");
    expect(m.text).toContain("xabarlarni oʻqimaydi");
    expect(m.text).toContain("AI yordamchi");
    expect(JSON.stringify(m.keyboard.inline_keyboard)).toContain("https://x.uz");
  });
});

describe("parentConfirmMessage (T-231)", () => {
  it("o'quvchi ismi bilan so'raydi; Ha tugmasi kodni, Yo'q tugmasi kodsiz", () => {
    const m = parentConfirmMessage("Eliboyeva Aziza", "AB12CD34");
    expect(m.text).toContain("Siz Eliboyeva Azizaning ota-onasimisiz?");
    const data = m.keyboard.inline_keyboard.flat().map((b) => ("callback_data" in b ? b.callback_data : ""));
    expect(data).toEqual(["pp:AB12CD34", "pn"]);
  });
});
