import { describe, expect, it } from "vitest";
import { daysLeft, formatDate, uzText } from "./labels";

describe("formatDate", () => {
  it("Toshkent vaqti (UTC+5) bilan, kun.oy.yil, soat:daqiqa", () => {
    expect(formatDate("2026-11-20T10:09:00Z")).toBe("20.11.2026, 15:09");
    expect(formatDate("2026-12-31T19:30:00Z")).toBe("01.01.2027, 00:30");
  });
});

describe("T-295: uzText va daysLeft", () => {
  it("toʻlov nomidagi ‘ va ' belgisini ʻ ga almashtiradi", () => {
    expect(uzText("Oylik to‘lov")).toBe("Oylik toʻlov");
    expect(uzText("Og'ir o'quv")).toBe("Ogʻir oʻquv");
    expect(uzText("Oylik")).toBe("Oylik");
  });
  it("qolgan kunni yuqoriga yaxlitlaydi, oʻtgan boʻlsa 0", () => {
    const now = Date.parse("2026-12-06T10:00:00Z");
    expect(daysLeft("2026-12-08T09:00:00Z", now)).toBe(2);
    expect(daysLeft("2026-12-01T00:00:00Z", now)).toBe(0);
  });
});
