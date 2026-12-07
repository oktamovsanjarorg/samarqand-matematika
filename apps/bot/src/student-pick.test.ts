import { describe, expect, it } from "vitest";
import type { RichMessage } from "grammy/types";
import {
  linkRowsOnly,
  mergeOutcome,
  pendingReply,
  pickOutcome,
  withNote,
  withRichNote,
} from "./student-pick";

describe("T-196 guruh tugmasi natijasi", () => {
  it("qabul qilinsa guruh nomi, guruhsiz bo'lsa 'guruhsiz' yoziladi", () => {
    expect(pickOutcome({ status: "done", name: "A B", group: "Kechki" }).note).toBe(
      "✅ Qabul qilindi: Kechki",
    );
    expect(pickOutcome({ status: "done", name: "A B", group: null }).note).toBe("✅ Qabul qilindi: guruhsiz");
    expect(pickOutcome({ status: "already", name: "A B", group: "Kechki" }).note).toContain(
      "Avval qabul qilingan",
    );
  });

  it("T-251, BR-S10: guruhda o'xshash yozuv bo'lsa 'Birlashtirildi' va ustoz yozgan ism", () => {
    const o = pickOutcome({ status: "merged", name: "Karimov Ali", group: "Kechki" });
    expect(o.toast).toBe("Birlashtirildi");
    expect(o.note).toBe("✅ Birlashtirildi: Karimov Ali (Kechki)");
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

describe("T-197 /yangi javobi", () => {
  it("bo'sh, hammasi, qisman, ruxsat yo'q va xato holatlari", () => {
    expect(pendingReply({ status: "ok", sent: 0, total: 0 })).toBe("Qabul kutayotgan oʻquvchi yoʻq.");
    expect(pendingReply({ status: "ok", sent: 3, total: 3 })).toContain("3 ta oʻquvchi yuqorida");
    expect(pendingReply({ status: "ok", sent: 30, total: 41 })).toContain("/yangi ni yana bosing");
    expect(pendingReply({ status: "forbidden" })).toContain("faqat ustoz");
    expect(pendingReply(null)).toContain("birozdan keyin");
  });
});

describe("T-221 Birlashtirish tugmasi natijasi", () => {
  it("BR-S10: birlashtirilsa ustoz yozgan ism va guruh yoziladi", () => {
    expect(mergeOutcome({ status: "done", name: "Karimov Ali", group: "Kechki" }).note).toBe(
      "✅ Birlashtirildi: Karimov Ali (Kechki)",
    );
    expect(mergeOutcome({ status: "done", name: "Karimov Ali", group: null }).note).toBe(
      "✅ Birlashtirildi: Karimov Ali (guruhsiz)",
    );
  });

  it("BR-S10: ruxsat yo'q, topilmadi yoki tarmoq xatosida xabar o'zgarmaydi", () => {
    for (const r of [{ status: "forbidden" } as const, { status: "missing" } as const, null]) {
      const o = mergeOutcome(r);
      expect(o.note).toBeNull();
      expect(o.toast.length).toBeGreaterThan(0);
    }
  });
});

describe("T-307: boy xabar oxiriga natija", () => {
  it("bloklar saqlanadi, ro'yxat bandidagi label olib tashlanadi, natija qalin paragraf bo'lib qo'shiladi", () => {
    const rich = {
      blocks: [
        { type: "heading", size: 3, text: "🆕 Yangi oʻquvchi" },
        { type: "list", items: [{ label: "•", blocks: [{ type: "paragraph", text: "Ali" }] }] },
      ],
    } as unknown as RichMessage;
    expect(withRichNote(rich, "✅ Qabul qilindi")).toEqual({
      blocks: [
        { type: "heading", size: 3, text: "🆕 Yangi oʻquvchi" },
        { type: "list", items: [{ blocks: [{ type: "paragraph", text: "Ali" }] }] },
        { type: "paragraph", text: { type: "bold", text: "✅ Qabul qilindi" } },
      ],
    });
  });
});
