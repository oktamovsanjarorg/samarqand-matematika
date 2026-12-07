import type { AdminOfflineTestDetail, OfflinePreview, OfflineRankingRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const testIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.offlineTest.deleteMany({ where: { id: { in: testIds } } });
  await f.cleanup();
});

/** Q1..Qn jadval: o'quvchi ismi fayldagi ism bilan moslanadi */
const matrix = (rows: [string, string][]) =>
  ["Ism;Q1;Q2;Q3;Q4", ...rows.map(([n, m]) => [n, ...[...m]].join(";"))].join("\n");

async function create(csv: string, scoring?: "PLAIN" | "RASCH") {
  const res = await f.call("POST", "/admin/offline-tests", f.teacher, {
    title: `Hisob ${Date.now()}`,
    date: "2026-12-01",
    csv,
    sections: [],
    ...(scoring ? { scoring } : {}),
  });
  const t = res.json() as AdminOfflineTestDetail;
  testIds.push(t.id);
  return t;
}

describe("T-310 offline test tahlil turi: oddiy yoki Rasch", () => {
  it("oddiy: ball = to'g'ri javoblar soni, eng ko'pi savollar soni, daraja yo'q, savollar teng", async () => {
    const csv = matrix([
      ["Ali Oddiy", "1101"],
      ["Vali Oddiy", "1000"],
    ]);
    const p = (
      await f.call("POST", "/admin/offline-tests/preview", f.teacher, { csv, scoring: "PLAIN" })
    ).json() as OfflinePreview;
    expect(p).toMatchObject({ scoring: "PLAIN", scaleMax: 4 });
    expect(p.rows.map((r) => [r.score, r.grade])).toEqual([
      [3, null],
      [1, null],
    ]);
    const t = await create(csv, "PLAIN");
    expect(t).toMatchObject({ scoring: "PLAIN", scaleMax: 4, avgScore: 2 });
    expect(t.rasch.items.every((i) => i.w === 1)).toBe(true);
    expect(t.rows.map((r) => r.score)).toEqual([3, 1]);
  });

  it("tanlanmasa Rasch (eski oqim): shablon shkalasi bilan", async () => {
    const t = await create(matrix([["Ali Rasch", "1101"]]));
    expect(t).toMatchObject({ scoring: "RASCH", scaleMax: 75 });
    expect(t.rows[0]?.score).not.toBe(3);
  });

  it("noma'lum tur 400", async () => {
    const res = await f.call("POST", "/admin/offline-tests/preview", f.teacher, {
      csv: matrix([["A", "1111"]]),
      scoring: "BOSHQA",
    });
    expect(res.statusCode).toBe(400);
  });

  it("reyting har xil hisoblangan testlarni natija foizi bilan solishtiradi", async () => {
    const s = await f.student();
    const name = `Foiz Oquvchi${Date.now() % 100000}`;
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { fullName: name } });
    await create(matrix([[name, "1111"]]), "PLAIN");
    await create(matrix([[name, "1100"]]), "PLAIN");
    const rank = (
      await f.call("GET", "/admin/offline-tests/ranking?days=0", f.teacher)
    ).json() as OfflineRankingRow[];
    expect(rank.find((r) => r.userId === s.id)).toMatchObject({
      tests: 2,
      avgResult: 75,
      bestResult: 100,
      lastResult: 50,
    });
  });
});
