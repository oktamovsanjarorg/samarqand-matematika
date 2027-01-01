import type { AdminOfflineTestDetail, OfflinePreview } from "@samarqand/shared";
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

describe("qog'oz testda tanlangan ism eslab qolinadi (T-422)", () => {
  it("BR-G04: ustoz bir marta tanlagan o'quvchi keyingi testda o'zi moslanadi", async () => {
    const s = await f.pupil();
    const { groupId } = await f.prisma.studentProfile.update({
      where: { userId: s.id },
      data: { fullName: "Roʻyxatdagi Ism" },
    });
    const name = `Faylda ${Date.now()}`;
    const file = { csv: `Ism;Q1;Q2\n${name};1;0\n`, groupIds: [groupId] };
    const preview = async () =>
      (await f.call("POST", "/admin/offline-tests/preview", f.teacher, file)).json<OfflinePreview>().rows[0];
    const create = async (date: string) => {
      const body = { ...file, title: `Eslab ${date}`, date, sections: [] };
      const t = (
        await f.call("POST", "/admin/offline-tests", f.teacher, body)
      ).json<AdminOfflineTestDetail>();
      testIds.push(t.id);
      return t;
    };
    expect((await preview())?.match).toBeNull();
    const first = await create("2026-12-01");
    const url = `/admin/offline-tests/${first.id}/results/${first.rows[0]?.id}`;
    expect((await f.call("PATCH", url, f.teacher, { userId: s.id })).statusCode).toBe(200);
    expect((await preview())?.match).toMatchObject({ userId: s.id, name: "Roʻyxatdagi Ism" });
    expect((await create("2026-12-08")).matched).toBe(1);
  });
});
