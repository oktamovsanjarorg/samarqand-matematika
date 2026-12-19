import { describe, expect, it } from "vitest";
import { MESSAGE_REPLIES, parentConfirmMessage, startMessage } from "./messages";

describe("startMessage (R-12)", () => {
  it("birinchi qator ism bilan salom, bitta tugma Mini App'ni ochadi; ism HTML'da qochiriladi", () => {
    const m = startMessage({ firstName: "Ali <b>", miniappUrl: "https://x.uz" });
    expect(m.text.split("\n")[0]).toBe("<b>Xush kelibsiz, Ali &lt;b&gt;!</b>");
    expect(m.keyboard.inline_keyboard).toEqual([
      [{ text: "Ilovani ochish", web_app: { url: "https://x.uz" } }],
    ]);
  });
});

describe("T-370 xodimga /start", () => {
  it("tugma panelning o'zini ochadi, Mini App'ni emas", () => {
    const m = startMessage({
      firstName: "U",
      miniappUrl: "https://x.uz",
      panelUrl: "https://x.uz/admin/login",
    });
    expect(m.keyboard.inline_keyboard).toEqual([
      [{ text: "Panelni ochish", web_app: { url: "https://x.uz/admin/login" } }],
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

describe("t1218 (BR-S13): guruhsiz foydalanuvchiga /start", () => {
  it("'guruhga qo'shilmagansiz, ustoz tasdiqlashini kuting' matni; a'zoga eski matn", () => {
    const lone = startMessage({ firstName: "U", miniappUrl: "https://x.uz", member: false });
    expect(lone.text).toContain("Siz hali guruhga qoʻshilmagansiz");
    expect(lone.text).not.toContain("AI yordamchi");
    const member = startMessage({ firstName: "U", miniappUrl: "https://x.uz", member: true });
    expect(member.text).toContain("AI yordamchi");
  });
});
