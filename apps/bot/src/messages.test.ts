import { describe, expect, it } from "vitest";
import { MESSAGE_REPLIES, parentConfirmMessage, startMessage } from "./messages";

describe("startMessage", () => {
  it("ism va brend bilan salomlashadi, Mini App tugmasi bor", () => {
    const m = startMessage({ firstName: "Ali", brand: "SMM", miniappUrl: "https://x.uz" });
    expect(m.text).toContain("Ali");
    expect(m.text).toContain("SMM");
    expect(JSON.stringify(m.keyboard.inline_keyboard)).toContain("https://x.uz");
  });
});

describe("T-370 xodimga /start", () => {
  it("tugma panelning o'zini ochadi, Mini App'ni emas", () => {
    const m = startMessage({
      firstName: "U",
      brand: "B",
      miniappUrl: "https://x.uz",
      panelUrl: "https://x.uz/admin/login",
    });
    expect(m.keyboard.inline_keyboard).toEqual([
      [{ text: "📐 Panelni ochish", web_app: { url: "https://x.uz/admin/login" } }],
    ]);
  });
});

describe("ustozga xabar (T-360)", () => {
  it("BR-X01: yetgani aytiladi, yetmagani yetdi deb aytilmaydi", () => {
    expect(MESSAGE_REPLIES.sent).toContain("ustozga yetdi");
    for (const s of ["limit", "long", "staff", "closed"] as const)
      expect(MESSAGE_REPLIES[s]).not.toContain("yetdi");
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
