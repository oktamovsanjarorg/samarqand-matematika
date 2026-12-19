import type { AdminDashboard, AdminGroupDetail, AdminStudentRow, MonthStats } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let groupId = "";
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: groupId } });
  await f.cleanup();
});

const get = async <T>(url: string) => (await f.call("GET", url, f.teacher)).json() as T;
const counts = async () => ({
  home: (await get<AdminDashboard>("/admin/dashboard")).stats.students,
  stats: (await get<MonthStats>("/admin/stats?month=2026-12")).students.total,
});
const rowsOf = (query: string) => get<AdminStudentRow[]>(`/admin/students?${query}`);

describe("BR-S12: oʻquvchi soni faqat haqiqiy oʻquvchilar", () => {
  it("BR-S12, BR-S13: begona, ota-ona va guruhsiz qabul qilingan sanalmaydi; faol guruhdagi sanaladi", async () => {
    const before = await counts();
    const guest = await f.student(false, true);
    const parent = await f.student(false, true);
    await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
    expect(await counts()).toEqual(before);

    const pupil = await f.student(false, true);
    await f.prisma.studentProfile.upsert({
      where: { userId: pupil.id },
      update: { acceptedAt: new Date() },
      create: { userId: pupil.id, acceptedAt: new Date() },
    });
    // BR-S13: guruhsiz qabul qilingan o'quvchi soniga kirmaydi
    expect(await counts()).toEqual(before);
    const inGroup = await f.pupil();
    expect(await counts()).toEqual({ home: before.home + 1, stats: before.stats + 1 });
    expect((await rowsOf("filter=all&group=none")).map((r) => r.id)).not.toContain(inGroup.id);

    const loose = (await rowsOf("filter=all&group=none")).map((r) => r.id);
    expect(loose).toContain(pupil.id);
    expect(loose).not.toContain(guest.id);
    expect(loose).not.toContain(parent.id);
    // Begona yoʻqolmaydi: koʻrib chiqish navbatida va «Hammasi»da GUEST boʻlib turadi
    expect((await rowsOf("filter=new")).map((r) => r.id)).toContain(guest.id);
    const all = new Map((await rowsOf("filter=all")).map((r) => [r.id, r.role]));
    expect([all.get(guest.id), all.get(parent.id), all.get(pupil.id)]).toEqual([
      "GUEST",
      "PARENT",
      "STUDENT",
    ]);
  });

  it("BR-S12: ota-onaga aylangan hisobning eski guruh profili guruh sonida yoʻq", async () => {
    const group = await f.prisma.group.create({ data: { name: `Mezon ${Date.now()}` } });
    groupId = group.id;
    const ids: string[] = [];
    for (let i = 0; i < 2; i += 1) {
      const s = await f.student(false, true);
      await f.prisma.studentProfile.upsert({
        where: { userId: s.id },
        update: { groupId, acceptedAt: new Date() },
        create: { userId: s.id, groupId, acceptedAt: new Date() },
      });
      ids.push(s.id);
    }
    await f.prisma.user.update({ where: { id: ids[1]! }, data: { role: "PARENT" } });
    const detail = await get<AdminGroupDetail>(`/admin/groups/${groupId}`);
    expect(detail.studentCount).toBe(1);
    expect(detail.students.map((s) => s.id)).toEqual([ids[0]]);
  });
});
