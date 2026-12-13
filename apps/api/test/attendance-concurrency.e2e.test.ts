import type { AdminGroupRow, AttendanceSheet } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AttendanceService } from "../src/groups/attendance.service";
import { NotifyService } from "../src/notify/notify.service";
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

const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
const settle = () => f.app.get(AttendanceService).settled();

async function groupOf(n: number) {
  const g = (await f.call("POST", "/admin/groups", f.teacher, { name: `Bir vaqtda ${n}` })).json()
    .id as string;
  groupIds.push(g);
  const students = [];
  for (let i = 0; i < n; i++) {
    const s = await f.student();
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { acceptedAt: new Date() } });
    students.push(s);
  }
  await f.call("POST", `/admin/groups/${g}/students`, f.teacher, { userIds: students.map((s) => s.id) });
  return { g, students };
}
type Mark = { userId: string; status: string; since?: string | null };
const put = (g: string, marks: Mark[]) =>
  f.call("PUT", `/admin/groups/${g}/attendance`, f.teacher, { date: TODAY, marks });
const seenAt = (sheet: AttendanceSheet, id: string) => sheet.rows.find((r) => r.userId === id)?.updatedAt;

describe("davomatni bir vaqtda belgilash (T-253, BR-G02)", () => {
  it("BR-G02: oraliqda boshqa xodim o'zgartirgan belgi ustidan yozilmaydi (409); yangilangach saqlanadi", async () => {
    const { g, students } = await groupOf(1);
    const a = students[0]!.id;
    // Ikkinchi xodim birinchisi ochgan varaqdan keyin belgiladi
    const other = (await put(g, [{ userId: a, status: "ABSENT" }])).json() as AttendanceSheet;
    const stale = await put(g, [{ userId: a, status: "PRESENT", since: null }]);
    expect(stale.statusCode).toBe(409);
    expect(stale.json()).toMatchObject({ code: "ATTENDANCE_CHANGED" });
    const fresh = await put(g, [{ userId: a, status: "PRESENT", since: seenAt(other, a) }]);
    expect(fresh.statusCode).toBe(200);
    // since berilmasa (AI agent) tekshirilmaydi
    expect((await put(g, [{ userId: a, status: "LATE" }])).statusCode).toBe(200);

    const now = (await f.call("GET", `/admin/groups/${g}/attendance?date=${TODAY}`, f.teacher)).json();
    const del = (since: string) =>
      f.call(
        "DELETE",
        `/admin/groups/${g}/attendance/${a}?date=${TODAY}&since=${encodeURIComponent(since)}`,
        f.teacher,
      );
    expect((await del("2026-01-01T00:00:00.000Z")).statusCode).toBe(409);
    expect((await del(seenAt(now as AttendanceSheet, a) ?? "")).statusCode).toBe(200);
  });

  it("BR-G03: fondagi xabar qayd etilishi updatedAt ni o'zgartirmaydi (yolg'on 409 yo'q)", async () => {
    const { g, students } = await groupOf(1);
    const a = students[0]!.id;
    const saved = (await put(g, [{ userId: a, status: "PRESENT", since: null }])).json() as AttendanceSheet;
    await settle();
    expect(f.messagesTo(students[0]!.telegramId)).toHaveLength(1);
    const res = await put(g, [{ userId: a, status: "LATE", since: seenAt(saved, a) }]);
    expect(res.statusCode).toBe(200);
  });

  it("T-253: xabar yuborilayotganda belgi yana o'zgarsa, yangi updatedAt eskisiga qaytmaydi (yolg'on 409 yo'q)", async () => {
    const { g, students } = await groupOf(1);
    const a = students[0]!.id;
    const notify = f.app.get(NotifyService);
    const original = notify.toUser.bind(notify);
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const spy = vi.spyOn(notify, "toUser").mockImplementationOnce(async (...args) => {
      await gate;
      return original(...args);
    });
    await put(g, [{ userId: a, status: "ABSENT" }]);
    // Birinchi xabar hali ketmagan: shu orada boshqa xodim belgini o'zgartirdi
    const later = (await put(g, [{ userId: a, status: "PRESENT" }])).json() as AttendanceSheet;
    release();
    await settle();
    spy.mockRestore();
    const res = await put(g, [{ userId: a, status: "LATE", since: seenAt(later, a) }]);
    expect(res.statusCode).toBe(200);
  });

  it("T-253: guruh faqat hamma a'zosi belgilanganda 'bugun belgilangan'; qisman soni bilan", async () => {
    const { g, students } = await groupOf(2);
    const [a, b] = students.map((s) => s.id) as [string, string];
    const row = async () =>
      ((await f.call("GET", "/admin/groups", f.teacher)).json() as AdminGroupRow[]).find((r) => r.id === g);
    expect(await row()).toMatchObject({ markedToday: false, markedTodayCount: 0 });
    await put(g, [{ userId: a, status: "PRESENT" }]);
    expect(await row()).toMatchObject({ markedToday: false, markedTodayCount: 1, studentCount: 2 });
    await put(g, [{ userId: b, status: "ABSENT" }]);
    expect(await row()).toMatchObject({ markedToday: true, markedTodayCount: 2 });
    // Chiqib ketganning belgisi hisobga olinmaydi
    await f.call("DELETE", `/admin/groups/${g}/students/${b}`, f.teacher);
    expect(await row()).toMatchObject({ markedToday: true, markedTodayCount: 1, studentCount: 1 });
  });
});
