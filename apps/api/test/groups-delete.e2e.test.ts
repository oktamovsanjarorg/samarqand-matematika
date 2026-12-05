import type { AdminStudentRow, TrashRow } from "@samarqand/shared";
import { FULL_ASSISTANT } from "./helpers";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const groupIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.cleanup();
});

async function group() {
  const g = (
    await f.call("POST", "/admin/groups", f.teacher, { name: `Oʻchiriladigan ${Date.now()}` })
  ).json();
  groupIds.push(g.id);
  return g.id as string;
}

describe("guruhni o'chirish (T-188)", () => {
  it("o'quvchilar guruhsiz qoladi, davomat o'chadi, audit'da nom qoladi", async () => {
    const g = await group();
    const s = await f.student();
    await f.call("POST", `/admin/groups/${g}/students`, f.teacher, { userIds: [s.id] });
    await f.call("PUT", `/admin/groups/${g}/attendance`, f.teacher, {
      date: "2026-11-02",
      marks: [{ userId: s.id, status: "PRESENT" }],
    });

    expect((await f.call("DELETE", `/admin/groups/${g}`, f.teacher)).statusCode).toBe(204);
    expect((await f.call("GET", `/admin/groups/${g}`, f.teacher)).statusCode).toBe(404);
    const row = (await f.call("GET", `/admin/students/${s.id}`, f.teacher)).json() as {
      student: AdminStudentRow;
    };
    expect(row.student.groupId).toBeNull();
    expect(await f.prisma.attendance.count({ where: { groupId: g } })).toBe(0);
    const log = await f.prisma.auditLog.findFirst({ where: { action: "group.delete", entityId: g } });
    expect(log?.data).toMatchObject({ students: 1, attendance: 1 });
    expect((await f.call("DELETE", `/admin/groups/${g}`, f.teacher)).statusCode).toBe(404);
  });

  it("BR-C06, T-261: guruh a'zolari, qo'shilgan vaqti va davomati bilan tiklanadi; ko'chgan o'quvchi joyida qoladi", async () => {
    const g = await group();
    const other = await group();
    const [stay, moved] = [await f.student(), await f.student()];
    await f.call("POST", `/admin/groups/${g}/students`, f.teacher, { userIds: [stay.id, moved.id] });
    const joined = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: stay.id } });
    await f.call("PUT", `/admin/groups/${g}/attendance`, f.teacher, {
      date: "2026-11-03",
      marks: [
        { userId: stay.id, status: "PRESENT" },
        { userId: moved.id, status: "ABSENT" },
      ],
    });
    expect((await f.call("DELETE", `/admin/groups/${g}`, f.teacher)).statusCode).toBe(204);
    await f.call("POST", `/admin/groups/${other}/students`, f.teacher, { userIds: [moved.id] });

    const mine = await f.prisma.trashItem.findFirstOrThrow({ where: { entity: "Group", entityId: g } });
    const list = (await f.call("GET", "/admin/trash", f.teacher)).json() as TrashRow[];
    expect(list.find((r) => r.id === mine.id)?.title).toMatch(/^Oʻchiriladigan /);
    expect((await f.call("POST", `/admin/trash/${mine.id}/restore`, f.teacher)).statusCode).toBe(200);

    const back = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: stay.id } });
    expect(back.groupId).toBe(g);
    expect(back.groupJoinedAt?.toISOString()).toBe(joined.groupJoinedAt?.toISOString());
    const mv = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: moved.id } });
    expect(mv.groupId).toBe(other);
    expect(await f.prisma.attendance.count({ where: { groupId: g } })).toBe(2);
  });

  it("ruxsat yo'q: guruhni axlat qutisidan faqat ustoz tiklaydi", async () => {
    const g = await group();
    expect((await f.call("DELETE", `/admin/groups/${g}`, f.teacher)).statusCode).toBe(204);
    const item = await f.prisma.trashItem.findFirstOrThrow({ where: { entity: "Group", entityId: g } });
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    const seen = (await f.call("GET", "/admin/trash", helper.headers)).json() as TrashRow[];
    expect(seen.some((r) => r.id === item.id)).toBe(false);
    expect((await f.call("POST", `/admin/trash/${item.id}/restore`, helper.headers)).statusCode).toBe(403);
    await f.prisma.trashItem.delete({ where: { id: item.id } });
  });

  it("ruxsat yo'q: yordamchi va o'quvchi guruhni o'chira olmaydi", async () => {
    const g = await group();
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    expect((await f.call("DELETE", `/admin/groups/${g}`, helper.headers)).statusCode).toBe(403);
    const s = await f.student();
    expect((await f.call("DELETE", `/admin/groups/${g}`, s.headers)).statusCode).toBe(403);
    expect((await f.call("GET", `/admin/groups/${g}`, f.teacher)).statusCode).toBe(200);
  });
});
