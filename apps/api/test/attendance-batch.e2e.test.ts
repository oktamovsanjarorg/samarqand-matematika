import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AttendanceService } from "../src/groups/attendance.service";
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
const OLD = "2026-11-02";
const OLD2 = "2026-11-04";
const settle = () => f.app.get(AttendanceService).settled();

async function setup() {
  const a = await f.student();
  const b = await f.student();
  await f.prisma.studentProfile.updateMany({
    where: { userId: { in: [a.id, b.id] } },
    data: { acceptedAt: new Date() },
  });
  const g = (await f.call("POST", "/admin/groups", f.teacher, { name: "Ommaviy guruh" })).json().id as string;
  groupIds.push(g);
  await f.call("POST", `/admin/groups/${g}/students`, f.teacher, { userIds: [a.id, b.id] });
  return { a, b, g };
}
const batch = (g: string, changes: unknown[], headers: Record<string, string> = f.teacher) =>
  f.call("PUT", `/admin/groups/${g}/attendance/batch`, headers, { changes });
const statuses = async (g: string) =>
  Object.fromEntries(
    (await f.prisma.attendance.findMany({ where: { groupId: g } })).map((r) => [
      `${r.userId}|${r.date.toISOString().slice(0, 10)}`,
      r.status,
    ]),
  );

describe("oylik jadvaldan ommaviy saqlash", () => {
  it("bir so'rovda bir nechta kun va o'quvchi yoziladi, belgi olib tashlanadi, audit yoziladi", async () => {
    const { a, b, g } = await setup();
    await batch(g, [{ userId: b.id, date: OLD, status: "LATE" }]);
    const res = await batch(g, [
      { userId: a.id, date: OLD, status: "PRESENT" },
      { userId: a.id, date: OLD2, status: "ABSENT" },
      { userId: b.id, date: OLD, status: null },
    ]);
    expect(res.statusCode).toBe(200);
    expect(await statuses(g)).toEqual({ [`${a.id}|${OLD}`]: "PRESENT", [`${a.id}|${OLD2}`]: "ABSENT" });
    expect(await f.prisma.auditLog.count({ where: { entityId: g, action: "attendance.mark" } })).toBe(3);
  });

  it("BR-G03: bugungi belgi uchun o'quvchiga xabar boradi, eski sana jim", async () => {
    const { a, b, g } = await setup();
    await batch(g, [
      { userId: a.id, date: TODAY, status: "ABSENT" },
      { userId: b.id, date: OLD, status: "ABSENT" },
    ]);
    await settle();
    expect(f.messagesTo(a.telegramId).length).toBe(1);
    expect(f.messagesTo(b.telegramId)).toEqual([]);
  });

  it("xato bo'lsa hech narsa yozilmaydi (kelajak sana, guruhda yo'q, takror katak, bo'sh)", async () => {
    const { a, g } = await setup();
    const stranger = await f.student();
    const bad = [
      [
        { userId: a.id, date: OLD, status: "PRESENT" },
        { userId: a.id, date: "2999-01-01", status: "PRESENT" },
      ],
      [
        { userId: a.id, date: OLD, status: "PRESENT" },
        { userId: stranger.id, date: OLD, status: "PRESENT" },
      ],
      [
        { userId: a.id, date: OLD, status: "PRESENT" },
        { userId: a.id, date: OLD, status: "ABSENT" },
      ],
      [],
    ];
    for (const changes of bad) expect((await batch(g, changes)).statusCode).toBe(400);
    expect(await statuses(g)).toEqual({});
  });

  it("ruxsat yo'q: o'quvchiga 403, tokensiz 401", async () => {
    const { a, g } = await setup();
    const changes = [{ userId: a.id, date: OLD, status: "PRESENT" }];
    expect((await batch(g, changes, a.headers)).statusCode).toBe(403);
    expect((await batch(g, changes, {})).statusCode).toBe(401);
    expect(await statuses(g)).toEqual({});
  });
});
