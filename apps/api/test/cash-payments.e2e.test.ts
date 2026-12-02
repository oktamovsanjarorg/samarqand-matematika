import type { GroupPaidRow, IncomeMonth, MyPayment } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
const DAY = 86_400_000;
const url = (userId: string) => `/admin/students/${userId}/cash-payments`;

beforeAll(async () => {
  f = await weeklyFixture();
  planId = (
    await f.prisma.plan.create({ data: { name: `Naqd ${Date.now()}`, priceUzs: 200_000, durationDays: 30 } })
  ).id;
});
afterAll(async () => {
  await f.cleanup();
  await f.prisma.plan.delete({ where: { id: planId } });
});

async function assistant(permissions: ("PAYMENTS" | "STUDENTS" | "GROUPS")[]) {
  const a = await f.student(false);
  await f.prisma.user.update({ where: { id: a.id }, data: { role: "ASSISTANT", permissions } });
  return a;
}

async function approvedParent(childId: string) {
  const p = await f.student(false);
  await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
  const child = await f.prisma.studentProfile.upsert({
    where: { userId: childId },
    update: { fullName: "Naqd Toʻlovchi" },
    create: { userId: childId, fullName: "Naqd Toʻlovchi" },
  });
  await f.prisma.parentLink.create({
    data: { parentId: p.id, studentId: child.id, status: "APPROVED", phone: "998900000001" },
  });
  return p;
}

describe("Naqd to'lov (T-210)", () => {
  it("BR-B09: ruxsat yo'q: o'quvchi, PAYMENTS'siz yordamchi va kirmagan odam", async () => {
    const s = await f.student(false);
    const other = await f.student(false);
    const noPay = await assistant(["STUDENTS"]);
    expect((await f.call("POST", url(s.id), other.headers, { planId })).statusCode).toBe(403);
    expect((await f.call("POST", url(s.id), noPay.headers, { planId })).statusCode).toBe(403);
    expect((await f.call("POST", url(s.id), {}, { planId })).statusCode).toBe(401);
    expect(await f.prisma.payment.count({ where: { userId: s.id } })).toBe(0);
  });

  it("BR-B09: naqd to'lov darhol tasdiqlangan, obuna ochiladi, o'quvchi va ota-onaga xabar", async () => {
    const s = await f.student(false);
    const p = await approvedParent(s.id);
    const res = await f.call("POST", url(s.id), f.teacher, { planId, note: "Oyisi berdi" });
    expect(res.statusCode).toBe(201);
    expect(res.json<MyPayment>()).toMatchObject({ status: "APPROVED", method: "CASH", amountUzs: 200_000 });
    const sub = await f.prisma.subscription.findFirstOrThrow({ where: { userId: s.id } });
    expect(sub.endsAt.getTime() - sub.startsAt.getTime()).toBe(30 * DAY);
    expect(f.messagesTo(s.telegramId).at(-1)).toContain("Naqd toʻlovingiz qabul qilindi: 200 000 soʻm");
    expect(f.messagesTo(p.telegramId).at(-1)).toContain("<b>Naqd Toʻlovchi</b> uchun 200 000 soʻm naqd");
    const card = (await f.call("GET", `/admin/students/${s.id}`, f.teacher)).json();
    expect(card.access.paid).toBe(true);
    const log = await f.prisma.auditLog.findFirst({
      where: { action: "payment.cash", entityId: sub.paymentId },
    });
    expect(log?.data).toMatchObject({ userId: s.id, amountUzs: 200_000 });
  });

  it("BR-B03, BR-B09: faol obuna oxiridan uzayadi; summa o'zgartirilsa shu summa yoziladi", async () => {
    const s = await f.student(false);
    await f.call("POST", url(s.id), f.teacher, { planId });
    const first = await f.prisma.subscription.findFirstOrThrow({ where: { userId: s.id } });
    const res = await f.call("POST", url(s.id), f.teacher, { planId, amountUzs: 150_000 });
    expect(res.json<MyPayment>().amountUzs).toBe(150_000);
    const last = await f.prisma.subscription.findFirstOrThrow({
      where: { userId: s.id },
      orderBy: { endsAt: "desc" },
    });
    expect(last.startsAt).toEqual(first.endsAt);
  });

  it("BR-B09: PAYMENTS huquqli yordamchi qayd etadi, ustoz ro'yxatda kim olganini ko'radi", async () => {
    const s = await f.student(false);
    const a = await assistant(["PAYMENTS"]);
    expect((await f.call("GET", "/admin/plans", a.headers)).statusCode).toBe(200);
    expect((await f.call("POST", url(s.id), a.headers, { planId })).statusCode).toBe(201);
    const list = (await f.call("GET", "/admin/payments?status=APPROVED", f.teacher)).json();
    const row = list.find((p: { student: { id: string } }) => p.student.id === s.id);
    expect(row).toMatchObject({ method: "CASH", recordedBy: "Oquvchi" });
    const receipt = await f.call("GET", `/admin/payments/${row.id}/receipt`, f.teacher);
    expect(receipt.statusCode).toBe(404);
  });

  it("BR-B09: noto'g'ri tarif, o'quvchi emas yoki kichik summa qayd etilmaydi", async () => {
    const s = await f.student(false);
    expect((await f.call("POST", url(s.id), f.teacher, { planId: "yoq" })).statusCode).toBe(404);
    expect((await f.call("POST", url("yoq"), f.teacher, { planId })).statusCode).toBe(404);
    expect((await f.call("POST", url(s.id), f.teacher, { planId, amountUzs: 10 })).statusCode).toBe(400);
    const teacher = await f.prisma.user.findUniqueOrThrow({ where: { telegramId: f.teacherTg } });
    expect((await f.call("POST", url(teacher.id), f.teacher, { planId })).statusCode).toBe(404);
  });

  it("BR-B09: oylik tushumda naqd alohida, Excel qatorida usuli bor", async () => {
    const s = await f.student(false);
    await f.call("POST", url(s.id), f.teacher, { planId, amountUzs: 123_000 });
    const month = new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 7);
    const m = (await f.call("GET", `/admin/income?month=${month}`, f.teacher)).json<IncomeMonth>();
    expect(m.cash.sumUzs).toBeGreaterThanOrEqual(123_000);
    expect(m.rows.find((r) => r.amountUzs === 123_000)).toMatchObject({ method: "CASH" });
  });

  it("BR-B09, T-216: guruh a'zolarining obunasi faqat to'lov huquqiga, to'laganda sana", async () => {
    const [paid, unpaid] = [await f.student(false), await f.student(false)];
    const g = (await f.call("POST", "/admin/groups", f.teacher, { name: `Naqd guruh ${Date.now()}` })).json();
    await f.call("POST", `/admin/groups/${g.id}/students`, f.teacher, { userIds: [paid.id, unpaid.id] });
    await f.call("POST", url(paid.id), f.teacher, { planId });
    const groupsOnly = await assistant(["GROUPS"]);
    expect((await f.call("GET", `/admin/groups/${g.id}/payments`, groupsOnly.headers)).statusCode).toBe(403);
    const rows = (await f.call("GET", `/admin/groups/${g.id}/payments`, f.teacher)).json<GroupPaidRow[]>();
    expect(rows.find((r) => r.userId === paid.id)?.paidUntil).toEqual(expect.any(String));
    expect(rows.find((r) => r.userId === unpaid.id)?.paidUntil).toBeNull();
    await f.prisma.group.delete({ where: { id: g.id } });
  });
});
