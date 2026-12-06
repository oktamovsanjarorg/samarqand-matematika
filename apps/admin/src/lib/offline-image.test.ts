import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { postText, shortName, topRows } from "./offline-image";

const row = (name: string, score: number, rank: number) => ({
  id: name,
  rank,
  line: rank,
  name,
  phone: null,
  userId: null,
  userName: null,
  answers: "cc",
  correct: 2,
  wrong: 0,
  blank: 0,
  percent: 100,
  score,
  grade: null,
  notifiedAt: null,
});

const test = {
  title: "Haftalik 1",
  date: "2026-12-05",
  scaleMax: 75,
  rows: [row("Karimov Aziz", 70, 1), row("Olimova Dilnoza Bahodir qizi", 70, 2), row("Sobirov", 60.5, 3)],
} as unknown as AdminOfflineTestDetail;

describe("kanal posti (T-266)", () => {
  it("familiyadan keyin ism bosh harfi; bitta so'z o'zgarmaydi", () => {
    expect(shortName("Karimov Aziz")).toBe("Karimov A.");
    expect(shortName("  olimova  dilnoza bahodir qizi ")).toBe("olimova D.");
    expect(shortName("Sobirov")).toBe("Sobirov");
  });

  it("post matni: sarlavha, sana, medallar, teng ball bir xil o'rin, Top N", () => {
    const text = postText(test, 10);
    expect(text).toContain("📊 Haftalik 1");
    expect(text).toContain("05.12.2026 · 3 ta qatnashchi");
    expect(text).toContain("🥇 Karimov A. — 70 ball");
    expect(text).toContain("🥇 Olimova D. — 70 ball");
    expect(text).toContain("🥉 Sobirov — 60,5 ball");
    expect(topRows(test, 0)).toHaveLength(3);
    expect(topRows({ ...test, rows: test.rows.slice(0, 1) } as AdminOfflineTestDetail, 20)).toHaveLength(1);
  });
});
