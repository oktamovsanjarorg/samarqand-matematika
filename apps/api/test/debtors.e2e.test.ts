import type { DebtRemindResult, FollowUpView, PaymentStudentRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
let groupId: string;
type Headers = Record<string, string>;
const tag = `Qarz${Date.now()}`;
beforeAll(async () => {
  f = await weeklyFixture();
  planId = (await f.prisma.plan.create({ data: { name: tag, priceUzs: 200_000, durationDays: 30 } })).id;
  groupId = (await f.prisma.group.create({ data: { name: tag } })).id;
});
afterAll(async () => {
  await f.prisma.user.deleteMany({ where: { telegramId: null, student: { fullName: { startsWith: tag } } } });
  await f.cleanup();
  await f.prisma.plan.delete({ where: { id: planId } });
  await f.prisma.group.delete({ where: { id: groupId } });
});

async function debtor(name: string) {
  const s = await f.student(false);
  const data = { fullName: `${tag} ${name}`, acceptedAt: new Date(), groupId };
  await f.prisma.studentProfile.upsert({
    where: { userId: s.id },
    update: data,
    create: { userId: s.id, ...data },
  });
  return s;
}
const row = async (name: string) =>
  (
    (
      await f.call("GET", `/admin/payments/students?q=${encodeURIComponent(`${tag} ${name}`)}`, f.teacher)
    ).json() as PaymentStudentRow[]
  )[0];
const mark = (id: string, body: object, h: Headers = f.teacher) =>
  f.call("POST", `/admin/payments/students/${id}/follow-ups`, h, body);
const remind = (userIds: string[], h: Headers = f.teacher) =>
  f.call("POST", "/admin/payments/remind", h, { userIds });
const pay = (id: string) => f.call("POST", `/admin/students/${id}/cash-payments`, f.teacher, { planId });

describe("qarzdorlar bilan ishlash (T-361)", () => {
  it("BR-B10: qo'ng'iroq, va'da va sabab yoziladi, yangisi birinchi; to'lagach ro'yxatdan ketadi", async () => {
    const s = await debtor("Vada");
    expect((await mark(s.id, { kind: "CALL", note: "koʻtarmadi" })).statusCode).toBe(201);
    const p = (await mark(s.id, { kind: "PROMISE", promisedAt: "2026-12-20" })).json() as FollowUpView;
    expect(p).toMatchObject({ kind: "PROMISE", promisedAt: "2026-12-20", note: null });
    expect(p.by).toBeTruthy();
    expect((await row("Vada"))?.followUps.map((x) => x.kind)).toEqual(["PROMISE", "CALL"]);
    expect((await mark(s.id, { kind: "REASON", note: " " })).statusCode).toBe(400);

    expect((await pay(s.id)).statusCode).toBe(201);
    expect((await row("Vada"))?.followUps).toEqual([]);
    // Obuna tugab yana qarzdor bo'lsa, eski va'da qaytib chiqmaydi
    await f.prisma.subscription.updateMany({ where: { userId: s.id }, data: { endsAt: new Date(0) } });
    expect(await row("Vada")).toMatchObject({ paidUntil: null, followUps: [] });
  });

  it("BR-B10: eslatma o'quvchi va ota-onaga boradi; qayta bosilsa, to'lagan va cheki borga ketmaydi", async () => {
    const s = await debtor("Eslatma");
    const parent = await f.student(false);
    await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
    const profile = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
    await f.prisma.parentLink.create({
      data: { parentId: parent.id, studentId: profile.id, status: "APPROVED", phone: "998900000005" },
    });
    const paid = await debtor("Tolagan");
    await pay(paid.id);
    const checking = await debtor("Chek");
    await f.prisma.payment.create({ data: { userId: checking.id, planId, amountUzs: 1 } });
    const manual = await f.prisma.user.create({
      data: {
        firstName: "Q",
        student: { create: { fullName: `${tag} Botsiz`, acceptedAt: new Date(), groupId } },
      },
    });
    const paidBefore = f.messagesTo(paid.telegramId).length;

    const res = await remind([s.id, paid.id, checking.id, manual.id, s.id]);
    expect(res.json() as DebtRemindResult).toEqual({ sent: 1, unreachable: 1, skipped: 2 });
    expect(f.messagesTo(s.telegramId).at(-1)).toContain("toʻlov hali qilinmagan");
    expect(f.messagesTo(parent.telegramId).at(-1)).toContain(`${tag} Eslatma`);
    expect(f.messagesTo(paid.telegramId)).toHaveLength(paidBefore);
    expect((await row("Eslatma"))?.followUps[0]?.kind).toBe("REMIND");
    expect(await row("Botsiz")).toMatchObject({ reachable: false, followUps: [] });

    const sent = f.messagesTo(s.telegramId).length;
    expect((await remind([s.id])).json()).toEqual({ sent: 0, unreachable: 0, skipped: 1 });
    expect(f.messagesTo(s.telegramId)).toHaveLength(sent);
  });

  it("BR-S08: o'chirilgan o'quvchi tiklansa yozuvlar qaytadi", async () => {
    const s = await debtor("Tiklash");
    await mark(s.id, { kind: "CALL" });
    await f.call("DELETE", `/admin/students/${s.id}`, f.teacher);
    const item = await f.prisma.trashItem.findFirstOrThrow({ where: { entity: "Student", entityId: s.id } });
    expect((await f.call("POST", `/admin/trash/${item.id}/restore`, f.teacher)).statusCode).toBe(200);
    expect((await row("Tiklash"))?.followUps).toHaveLength(1);
  });

  it("ruxsat yo'q: o'quvchi, PAYMENTS huquqisiz yordamchi, kirmagan; noma'lum o'quvchi 404", async () => {
    const s = await debtor("Ruxsat");
    const a = await f.student(false);
    await f.call("POST", "/admin/staff", f.teacher, { userId: a.id, permissions: ["STUDENTS"] });
    for (const [h, code] of [
      [s.headers, 403],
      [a.headers, 403],
      [{}, 401],
    ] as const) {
      expect((await mark(s.id, { kind: "CALL" }, h)).statusCode).toBe(code);
      expect((await remind([s.id], h)).statusCode).toBe(code);
    }
    expect((await mark("yoq", { kind: "CALL" })).statusCode).toBe(404);
    expect((await remind([])).statusCode).toBe(400);
  });
});
