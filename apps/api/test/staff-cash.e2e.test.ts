import { type AdminStudentCard, type PaymentStudentRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
let groupId: string;
const tag = `Naqdchi${Date.now()}`;

beforeAll(async () => {
  f = await weeklyFixture();
  planId = (
    await f.prisma.plan.create({
      data: { name: `Naqdchi ${Date.now()}`, priceUzs: 90_000, durationDays: 30 },
    })
  ).id;
  groupId = (await f.prisma.group.create({ data: { name: tag } })).id;
});
afterAll(async () => {
  await f.cleanup();
  await f.prisma.plan.delete({ where: { id: planId } });
  await f.prisma.group.delete({ where: { id: groupId } });
});

/** Guruhdagi qabul qilingan o'quvchi */
async function pupil() {
  const s = await f.student(false);
  const data = { fullName: `${tag} Oquvchi`, acceptedAt: new Date(), groupId };
  await f.prisma.studentProfile.upsert({
    where: { userId: s.id },
    update: data,
    create: { userId: s.id, ...data },
  });
  return s;
}

async function helper(permissions: ("CASH" | "PAYMENTS" | "STUDENTS")[]) {
  const a = await f.student(false);
  await f.prisma.user.update({ where: { id: a.id }, data: { role: "ASSISTANT", permissions } });
  return a;
}

describe("t1218: to'lov statistikasi yashirin yordamchi (CASH)", () => {
  it("statistika, tushum, cheklar va ro'yxatlar 403; naqd to'lov va qidiruv ochiq, summasiz", async () => {
    const s = await pupil();
    const a = await helper(["CASH", "STUDENTS"]);
    for (const url of [
      "/admin/stats/payments",
      "/admin/income?month=2026-12",
      "/admin/income/forecast",
      "/admin/payments?status=APPROVED",
      "/admin/payments/students?filter=unpaid",
      "/admin/payments/students?q=",
      `/admin/groups/${groupId}/payments`,
    ]) {
      const res = await f.call("GET", url, a.headers);
      expect(res.statusCode, url).toBe(403);
    }
    expect((await f.call("GET", "/admin/plans", a.headers)).statusCode).toBe(200);
    const paid = await f.call("POST", `/admin/students/${s.id}/cash-payments`, a.headers, {
      planId,
      amountUzs: 85_000,
    });
    expect(paid.statusCode).toBe(201);

    const rows = (await f.call("GET", `/admin/payments/students?q=${tag}`, a.headers)).json<
      PaymentStudentRow[]
    >();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.paidUntil).not.toBeNull();
    expect(rows[0]?.lastPayment).toBeNull();
    const card = (await f.call("GET", `/admin/students/${s.id}`, a.headers)).json<AdminStudentCard>();
    expect(card.paidUntil).not.toBeNull();
    expect(card.payments).toEqual([]);

    // Ustoz va to'liq huquqli yordamchi summani ko'radi
    const full = await helper(["PAYMENTS", "STUDENTS"]);
    const fullCard = (await f.call("GET", `/admin/students/${s.id}`, full.headers)).json<AdminStudentCard>();
    expect(fullCard.payments).toHaveLength(1);
    const teacher = (await f.call("GET", `/admin/payments/students?q=${tag}`, f.teacher)).json<
      PaymentStudentRow[]
    >();
    expect(teacher[0]?.lastPayment).toMatchObject({ amountUzs: 85_000, method: "CASH" });
  });

  it("t1218: huquqsiz yordamchi naqd to'lov kirita olmaydi", async () => {
    const s = await pupil();
    const a = await helper(["STUDENTS"]);
    const res = await f.call("POST", `/admin/students/${s.id}/cash-payments`, a.headers, { planId });
    expect(res.statusCode).toBe(403);
  });
});
