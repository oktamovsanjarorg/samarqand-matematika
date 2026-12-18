import { describe, expect, it } from "vitest";
import { nextLesson } from "../src/students/next-lesson";

/** 2026-12-17 payshanba; Toshkent = UTC+5 */
const at = (hhmm: string) => new Date(`2026-12-17T${hhmm}:00+05:00`);
const SCHEDULE = "Se/Pay/Shan 16:00";

describe("keyingi dars (R-02)", () => {
  it("bugungi dars boshlangunicha va boshlanganidan 90 daqiqa ichida bugun", () => {
    for (const now of [at("00:30"), at("17:30")])
      expect(nextLesson(SCHEDULE, null, now)).toEqual({ date: "2026-12-17", time: "16:00" });
  });

  it("dars o'tgan yoki bugun belgilangan bo'lsa keyingi dars kuni", () => {
    const saturday = { date: "2026-12-19", time: "16:00" };
    expect(nextLesson(SCHEDULE, null, at("17:31"))).toEqual(saturday);
    expect(nextLesson(SCHEDULE, "2026-12-17", at("10:00"))).toEqual(saturday);
  });

  it("vaqtsiz jadval; haftada bir kun bo'lsa keyingi haftaga o'tadi", () => {
    expect(nextLesson("Payshanba", null, at("23:00"))).toEqual({ date: "2026-12-17", time: null });
    expect(nextLesson("Payshanba", "2026-12-17", at("23:00"))).toEqual({ date: "2026-12-24", time: null });
  });

  it("jadval yo'q yoki tushunilmasa null", () => {
    expect(nextLesson(null, null, at("10:00"))).toBeNull();
    expect(nextLesson("kelishiladi", null, at("10:00"))).toBeNull();
  });
});
