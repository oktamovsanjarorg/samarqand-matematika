import type { QuickTarget } from "@samarqand/shared";
import type { Message } from "grammy/types";
import { describe, expect, it } from "vitest";
import { createAttachStore } from "./attach-store";
import { fileOf, fromBot } from "./quick-attach";
import { attachOutcome, menuKeyboard, menuText, orderTargets, parsePick } from "./quick-attach-text";

const t = (id: string, questionCount: number, title = `Test ${id}`): QuickTarget => ({
  id,
  title,
  questionCount,
  pageCount: 2,
  keyMissing: questionCount,
});
const key = (answers: number) => ({ kind: "key" as const, text: "abcd", answers });

describe("T-342 'Qaysi testga biriktiray?' ro'yxati", () => {
  it("savollar soni kalitga teng testlar birinchi va 🎯 belgili", () => {
    const tests = orderTargets([t("a", 30), t("b", 5), t("c", 5)], key(5));
    expect(tests.map((x) => x.id)).toEqual(["b", "c", "a"]);
    const rows = menuKeyboard("tok123", tests, key(5));
    expect(rows[0]?.[0]).toEqual({ text: "🎯 Test b · 5 savol", callback_data: "qa:tok123:0" });
    expect(rows[2]?.[0]?.text).toBe("📝 Test a · 30 savol");
    expect(rows.at(-1)?.[0]).toEqual({ text: "✖️ Bekor qilish", callback_data: "qa:tok123:x" });
  });

  it("rasmlar: tartib o'zgarmaydi, sahifalar soni ko'rinadi; uzun nom qisqaradi", () => {
    const p = { kind: "pages" as const, fileIds: ["f1", "f2"] };
    const tests = orderTargets([t("a", 30, "Juda uzun nomli test ".repeat(4)), t("b", 5)], p);
    expect(tests.map((x) => x.id)).toEqual(["a", "b"]);
    const label = menuKeyboard("tok123", tests, p)[0]?.[0]?.text ?? "";
    expect(label).toMatch(/…/);
    expect(label).toMatch(/2 sahifa$/);
    expect(menuText(p)).toMatch(/^🖼 2 ta rasm/);
    expect(menuText(key(30))).toMatch(/Qaysi testga biriktiray\?$/);
  });

  it("callback_data 64 baytdan oshmaydi va qayta o'qiladi", () => {
    const rows = menuKeyboard("AbCd_-12", [t("a", 5)], key(5));
    for (const r of rows) {
      const b = r[0];
      const data = b && "callback_data" in b ? (b.callback_data ?? "") : "";
      expect(Buffer.byteLength(data)).toBeLessThanOrEqual(64);
      expect(parsePick(data)?.token).toBe("AbCd_-12");
    }
    expect(parsePick("qa:AbCd_-12:x")).toEqual({ token: "AbCd_-12", index: null });
    expect(parsePick("qa:bad")).toBeNull();
  });

  it("natija matnlari", () => {
    expect(attachOutcome({ status: "key", title: "T", regraded: 3 }).note).toBe(
      "✅ Kalit saqlandi: «T». 3 ta natija qayta baholandi",
    );
    expect(attachOutcome({ status: "pages", title: "T", added: 2, failed: 1, pageCount: 4 }).note).toBe(
      "✅ «T»: 2 ta sahifa qoʻshildi, jami 4 ta. ⚠️ 1 ta rasmni olib boʻlmadi",
    );
    const bad = attachOutcome({ status: "invalid", title: "T", errors: ["5-savol javobi yoʻq"] });
    expect(bad.note).toBeNull();
    expect(bad.reply).toBe("⚠️ «T»ga saqlanmadi:\n• 5-savol javobi yoʻq");
    expect(attachOutcome(null).note).toBeNull();
    expect(attachOutcome({ status: "forbidden" }).note).toBeNull();
  });
});

describe("T-342 xotiradagi tanlovlar", () => {
  it("faqat egasiga, muddati o'tsa yo'q", () => {
    let now = 0;
    const s = createAttachStore(1000, 10, () => now);
    const token = s.put({ userId: 7, payload: key(5), testIds: ["a"] });
    expect(s.get(token, 8)).toBeNull();
    expect(s.get(token, 7)?.testIds).toEqual(["a"]);
    now = 2000;
    expect(s.get(token, 7)).toBeNull();
  });

  it("eng eskisi chiqariladi", () => {
    const s = createAttachStore(1000, 2, () => 0);
    const first = s.put({ userId: 1, payload: key(5), testIds: [] });
    s.put({ userId: 1, payload: key(5), testIds: [] });
    s.put({ userId: 1, payload: key(5), testIds: [] });
    expect(s.get(first, 1)).toBeNull();
  });
});

describe("T-342 fayl turi", () => {
  const msg = (m: object) => ({ message_id: 5, ...m }) as unknown as Message;
  it("rasm: eng katta o'lcham; rasm-hujjat; PDF; boshqa", () => {
    expect(fileOf(msg({ photo: [{ file_id: "small" }, { file_id: "big" }] }))).toEqual({
      kind: "image",
      fileId: "big",
      at: 5,
    });
    expect(fileOf(msg({ document: { file_id: "d", mime_type: "image/png" } }))).toMatchObject({
      kind: "image",
    });
    expect(fileOf(msg({ document: { file_id: "d", mime_type: "application/pdf" } })).kind).toBe("pdf");
    expect(fileOf(msg({ voice: { file_id: "v" } })).kind).toBe("other");
  });
});

describe("T-342 botning o'z xabari qayta yuborilsa so'ralmaydi", () => {
  const msg = (m: object) => ({ message_id: 1, ...m }) as unknown as Message;
  it("botdan forward yoki via_bot — o'zimizniki; boshqa joydan forward — yo'q", () => {
    const user = (id: number) => ({ forward_origin: { type: "user", date: 0, sender_user: { id } } });
    expect(fromBot(msg(user(42)), 42)).toBe(true);
    expect(fromBot(msg({ via_bot: { id: 42 } }), 42)).toBe(true);
    expect(fromBot(msg(user(7)), 42)).toBe(false);
    expect(fromBot(msg({ forward_origin: { type: "channel", date: 0 } }), 42)).toBe(false);
    expect(fromBot(msg({}), 42)).toBe(false);
  });
});
