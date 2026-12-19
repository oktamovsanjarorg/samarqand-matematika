import type { AdminDashboard } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AttendanceReminder } from "../src/groups/attendance-reminder";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const groupIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.prisma.appSetting.deleteMany({ where: { key: { startsWith: "attrem:" } } });
  await f.cleanup();
});

/** Bugun Toshkent vaqti bilan hh:mm */
function today(h: number, m = 0) {
  const d = new Date(Date.now() + 5 * 3_600_000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h - 5, m));
}
const tag = () => Math.random().toString(36).slice(2, 8);

async function group(schedule: string) {
  const g = await f.prisma.group.create({ data: { name: `Jadval ${tag()}`, schedule } });
  groupIds.push(g.id);
  const s = await f.student();
  await f.prisma.studentProfile.update({
    where: { userId: s.id },
    data: { groupId: g.id, acceptedAt: new Date() },
  });
  return { g, s };
}

describe("T-270 jadval bo'yicha bugungi darslar va davomat eslatmasi", () => {
  it("bosh sahifada bugungi dars; dars o'tib davomat yo'q bo'lsa bitta eslatma, ikkinchi marta yo'q", async () => {
    const { g } = await group("Har kuni 08:00");
    const reminder = f.app.get(AttendanceReminder);
    const d = (await f.call("GET", "/admin/dashboard", f.teacher)).json() as AdminDashboard;
    expect(d.lessonsToday).toContainEqual({
      groupId: g.id,
      name: g.name,
      time: "08:00",
      members: 1,
      marked: 0,
    });

    expect(await reminder.tick(today(9, 0))).toBe(0);
    const before = f.messagesTo(f.teacherTg).length;
    expect(await reminder.tick(today(9, 31))).toBeGreaterThanOrEqual(1);
    const msgs = f.messagesTo(f.teacherTg).slice(before);
    expect(
      msgs.some((m) =>
        m.includes(
          `<b>⏰ ${g.name} davomati olinmagan</b>\nDars: <b>08:00 da boshlangan</b>\nOʻquvchi: <b>1 ta</b>`,
        ),
      ),
    ).toBe(true);
    expect(await reminder.tick(today(10, 0))).toBe(0);
  });

  it("davomat olingan, vaqtsiz yoki bugun darsi yo'q guruhga eslatma yo'q", async () => {
    const done = await group("Har kuni 07:00");
    await f.call("PUT", `/admin/groups/${done.g.id}/attendance`, f.teacher, {
      date: today(12).toISOString().slice(0, 10),
      marks: [{ userId: done.s.id, status: "PRESENT" }],
    });
    const noTime = await group("Har kuni");
    const before = f.messagesTo(f.teacherTg).length;
    await f.app.get(AttendanceReminder).tick(today(20));
    const msgs = f.messagesTo(f.teacherTg).slice(before).join("\n");
    expect(msgs).not.toContain(done.g.name);
    expect(msgs).not.toContain(noTime.g.name);
    const d = (await f.call("GET", "/admin/dashboard", f.teacher)).json() as AdminDashboard;
    expect(d.lessonsToday.find((l) => l.groupId === done.g.id)).toMatchObject({ marked: 1, members: 1 });
    expect(d.lessonsToday.find((l) => l.groupId === noTime.g.id)?.time).toBeNull();
  });
});
