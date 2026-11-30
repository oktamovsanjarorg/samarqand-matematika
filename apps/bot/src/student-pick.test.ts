import { describe, expect, it } from "vitest";
import { linkRowsOnly, pickOutcome, withNote } from "./student-pick";

describe("T-196 guruh tugmasi natijasi", () => {
  it("qabul qilinsa guruh nomi, guruhsiz bo'lsa 'onlayn' yoziladi", () => {
    expect(pickOutcome({ status: "done", name: "A B", group: "Kechki" }).note).toBe(
      "✅ Qabul qilindi: Kechki",
    );
    expect(pickOutcome({ status: "done", name: "A B", group: null }).note).toBe(
      "✅ Qabul qilindi: onlayn, guruhsiz",
    );
    expect(pickOutcome({ status: "already", name: "A B", group: "Kechki" }).note).toContain(
      "Avval qabul qilingan",
    );
  });

  it("ruxsat yo'q, topilmadi yoki tarmoq xatosida xabar o'zgarmaydi", () => {
    for (const r of [{ status: "forbidden" } as const, { status: "missing" } as const, null]) {
      const o = pickOutcome(r);
      expect(o.note).toBeNull();
      expect(o.toast.length).toBeGreaterThan(0);
    }
  });

  it("guruh tugmalari olinadi, panel havolasi qoladi", () => {
    const rows = linkRowsOnly({
      inline_keyboard: [
        [{ text: "G", callback_data: "ng:a:b" }],
        [{ text: "Panel", url: "https://x/students" }],
      ],
    });
    expect(rows).toEqual([[{ text: "Panel", url: "https://x/students" }]]);
    expect(linkRowsOnly(undefined)).toEqual([]);
  });

  it("asl formatlash saqlanadi, natija oxiriga qo'shiladi", () => {
    const entities = [{ type: "bold" as const, offset: 17, length: 3 }];
    expect(withNote({ text: "🆕 Yangi oʻquvchi: A B", entities }, "✅ ok")).toEqual({
      text: "🆕 Yangi oʻquvchi: A B\n\n✅ ok",
      entities,
    });
  });
});
