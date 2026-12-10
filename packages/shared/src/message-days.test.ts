import { describe, expect, it } from "vitest";
import { byDay, messageDay, messageTime } from "./message-days";

const NOW = new Date("2026-12-10T06:00:00Z").getTime();

describe("T-359 suhbat kunlari (Toshkent)", () => {
  it("kun Toshkent yarim tunida almashadi", () => {
    expect(messageDay("2026-12-09T19:00:00Z", NOW)).toBe("Bugun");
    expect(messageDay("2026-12-09T18:59:00Z", NOW)).toBe("Kecha");
    expect(messageDay("2026-12-08T18:59:00Z", NOW)).toBe("8-dekabr");
    expect(messageDay("2025-12-31T18:59:00Z", NOW)).toBe("31-dekabr 2025");
    expect(messageTime("2026-12-09T19:05:00Z")).toBe("00:05");
  });
  it("tartib saqlanadi, bir kundagilar bitta guruhda", () => {
    const m = (createdAt: string) => ({ createdAt });
    const days = byDay(
      [m("2026-12-09T10:00:00Z"), m("2026-12-10T01:00:00Z"), m("2026-12-10T02:00:00Z")],
      NOW,
    );
    expect(days.map((d) => [d.day, d.items.length])).toEqual([
      ["Kecha", 1],
      ["Bugun", 2],
    ]);
  });
});
