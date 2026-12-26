import type { TransferDownload } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId = "";
const trash: string[] = [];
const logs: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
  const plan = { name: "Oʻchirilganlar tarifi", priceUzs: 500_000, durationDays: 30 };
  planId = (await f.prisma.plan.create({ data: plan })).id;
});
afterAll(async () => {
  await f.prisma.trashItem.deleteMany({ where: { entityId: { in: trash } } });
  await f.prisma.auditLog.deleteMany({ where: { entityId: { in: logs } } });
  await f.prisma.payment.deleteMany({ where: { planId } });
  await f.prisma.plan.deleteMany({ where: { id: planId } });
  await f.cleanup();
});

const DAY = new Date("2026-12-07T00:00:00Z");
const file = async () => {
  const res = await f.call("POST", "/admin/transfer", f.teacher);
  expect(res.statusCode).toBe(200);
  return res.json<TransferDownload>().file;
};
const remove = async (id: string) => {
  trash.push(id);
  expect((await f.call("DELETE", `/admin/students/${id}`, f.teacher)).statusCode).toBeLessThan(300);
};

/** To'lovi, davomati, yozishmasi va test natijasi bor o'quvchi */
async function busy(fullName: string) {
  const s = await f.pupil();
  const profile = await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { fullName } });
  const groupId = profile.groupId ?? "";
  const money = { amountUzs: 300_000, method: "CASH" as const, status: "APPROVED" as const };
  const pay = await f.prisma.payment.create({ data: { userId: s.id, planId, ...money } });
  await f.prisma.attendance.create({ data: { userId: s.id, groupId, date: DAY, status: "PRESENT" } });
  await f.prisma.directMessage.create({ data: { userId: s.id, text: "Salom", direction: "IN" } });
  const test = { title: "Oʻchadigan", date: DAY, format: "matrix", questionCount: 2, rasch: {}, scaleMax: 2 };
  const row = { line: 1, name: "Q", answers: "cw", correct: 1, wrong: 1, blank: 0, percent: 50, score: 1 };
  const results = { create: { ...row, userId: s.id } };
  const t = await f.prisma.offlineTest.create({ data: { ...test, publishedAt: DAY, results } });
  return { ...s, groupId, payId: pay.id, testId: t.id };
}

describe("T-410 oʻchirilganlar maʼlumotlar faylida (BR-E01)", () => {
  it("BR-E01: oʻchirilgan oʻquvchi toʻlovi, davomati, yozishmasi va natijasi bilan, bir marta", async () => {
    const s = await busy("Oʻchirilgan Sinovi");
    await remove(s.id);
    const x = await file();
    const group = await f.prisma.group.findUniqueOrThrow({ where: { id: s.groupId } });
    const found = x.students.filter((y) => y.telegramId === String(s.telegramId));
    expect(found).toMatchObject([
      {
        id: s.id,
        fullName: "Oʻchirilgan Sinovi",
        groupId: null,
        lastGroup: { id: group.id, name: group.name },
      },
    ]);
    expect(found[0]?.deletedAt).toBeTruthy();
    const own = { studentId: s.id, deletedAt: expect.any(String) };
    expect(x.payments.filter((y) => y.id === s.payId)).toMatchObject([{ ...own, amount: 300_000 }]);
    expect(x.attendance.filter((y) => y.studentId === s.id)).toMatchObject([{ ...own, date: "2026-12-07" }]);
    expect(x.messages.filter((y) => y.userId === s.id)).toMatchObject([{ text: "Salom" }]);
    expect(x.results.filter((y) => y.testId === s.testId)).toMatchObject([{ studentId: s.id }]);

    // Test ham o'chsa natijasi qoladi, "o'chirilgan" belgisi bilan
    trash.push(s.testId);
    expect((await f.call("DELETE", `/admin/offline-tests/${s.testId}`, f.teacher)).statusCode).toBeLessThan(
      300,
    );
    const after = (await file()).results.filter((y) => y.testId === s.testId);
    expect(after).toMatchObject([{ ...own, title: "Oʻchadigan", correct: 1 }]);
  });

  it("BR-E01: oʻchirilib qayta kirgan odam bir marta, eski toʻlovi hozirgi yozuvida", async () => {
    const s = await busy("Qaytgan Sinovi");
    await remove(s.id);
    const again = await f.prisma.user.create({
      data: { telegramId: s.telegramId, firstName: "Qaytgan", student: { create: { acceptedAt: DAY } } },
    });
    const x = await file();
    const found = x.students.filter((y) => y.telegramId === String(s.telegramId));
    expect(found).toMatchObject([{ id: again.id, deletedAt: null }]);
    expect(x.payments.filter((y) => y.id === s.payId)).toMatchObject([{ studentId: again.id }]);
    expect(x.attendance.filter((y) => y.studentId === again.id)).toHaveLength(1);
  });

  it("BR-E01: importda kiritilib, guruhi nusxasiz oʻchganlar: qaysi biri nomaʼlum boʻlsa ikkisi ham yoziladi", async () => {
    const [byImport, later] = [await f.student(false), await f.student(false)];
    const at = new Date("2026-11-02T03:00:00Z");
    await f.prisma.user.update({ where: { id: byImport.id }, data: { createdAt: at } });
    await f.prisma.studentProfile.updateMany({
      where: { userId: { in: [byImport.id, later.id] } },
      data: { groupId: null, acceptedAt: at },
    });
    const ids = ["a", "b"].map((x) => `${x}-${byImport.id}`);
    logs.push(...ids, byImport.id);
    const done = new Date(at.getTime() + 500);
    await f.prisma.auditLog.createMany({
      data: ids.flatMap((groupId, i) => [
        {
          ...{ action: "student.create", entity: "User", createdAt: done },
          data: { source: "excel", created: 1, groupId },
        },
        {
          ...{ action: "group.delete", entity: "Group", entityId: groupId, createdAt: new Date() },
          data: { name: `Qish-${i + 1}` },
        },
      ]),
    });
    const x = await file();
    const last = (id: string) => x.students.find((y) => y.id === id)?.lastGroup;
    expect(last(byImport.id)).toEqual({ id: ids.join("|"), name: "Qish-1 yoki Qish-2" });
    expect(last(later.id)).toBeNull();
    expect(x.groups.filter((g) => ids.includes(g.id)).map((g) => [g.name, !!g.deletedAt])).toEqual([
      ["Qish-1", true],
      ["Qish-2", true],
    ]);
    await f.prisma.auditLog.deleteMany({ where: { action: "student.create", createdAt: done } });
  });
});
