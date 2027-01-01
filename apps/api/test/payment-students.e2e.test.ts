import type { PaymentStudentRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
let groupId: string;
const tag = `Royxat${Date.now()}`;
const list = (q: string, headers: Record<string, string> = f.teacher) =>
  f.call("GET", `/admin/payments/students?${q}`, headers);

beforeAll(async () => {
  f = await weeklyFixture();
  planId = (
    await f.prisma.plan.create({
      data: { name: `Royxat ${Date.now()}`, priceUzs: 200_000, durationDays: 30 },
    })
  ).id;
  groupId = (await f.prisma.group.create({ data: { name: tag } })).id;
});
afterAll(async () => {
  await f.cleanup();
  await f.prisma.plan.delete({ where: { id: planId } });
  await f.prisma.group.delete({ where: { id: groupId } });
});

/** Qabul qilingan o'quvchi: ismida umumiy belgi bor, qidiruv shu bilan topadi */
async function accepted(name: string, inGroup = true) {
  const s = await f.student(false);
  const data = { fullName: `${tag} ${name}`, acceptedAt: new Date(), groupId: inGroup ? groupId : null };
  await f.prisma.studentProfile.upsert({
    where: { userId: s.id },
    update: data,
    create: { userId: s.id, ...data },
  });
  return s;
}

const names = (rows: PaymentStudentRow[]) => rows.map((r) => r.name.replace(`${tag} `, "")).sort();

describe("To'lovlar sahifasidagi o'quvchilar (T-220)", () => {
  it("T-220: ruxsat yo'q: o'quvchi, PAYMENTS'siz yordamchi va kirmagan odam", async () => {
    const s = await f.student(false);
    const a = await f.student(false);
    await f.prisma.user.update({
      where: { id: a.id },
      data: { role: "ASSISTANT", permissions: ["STUDENTS"] },
    });
    expect((await list("", s.headers)).statusCode).toBe(403);
    expect((await list("", a.headers)).statusCode).toBe(403);
    expect((await list("", {})).statusCode).toBe(401);
    await f.prisma.user.update({ where: { id: a.id }, data: { permissions: ["PAYMENTS"] } });
    expect((await list("", a.headers)).statusCode).toBe(200);
  });

  it("T-220: qidiruv, filtr, obuna holati, oxirgi naqd to'lov; faqat guruhdagilar", async () => {
    const paid = await accepted("Tolagan");
    await accepted("Tolamagan");
    await f.student(false); // qabul qilinmagan: ro'yxatda yo'q
    await accepted("Guruhsiz", false); // guruhda emas: to'lovlar ro'yxatida yo'q
    await f.call("POST", `/admin/students/${paid.id}/cash-payments`, f.teacher, {
      planId,
      amountUzs: 180_000,
    });

    const all = (await list(`q=${tag}`)).json<PaymentStudentRow[]>();
    expect(names(all)).toEqual(["Tolagan", "Tolamagan"]);
    const row = all.find((r) => r.id === paid.id);
    expect(row?.paidUntil).not.toBeNull();
    expect(row?.lastPayment).toMatchObject({ amountUzs: 180_000, method: "CASH" });

    expect(names((await list(`q=${tag}&filter=paid`)).json())).toEqual(["Tolagan"]);
    expect(names((await list(`q=${tag}&filter=unpaid`)).json())).toEqual(["Tolamagan"]);
    expect(names((await list(`q=${tag}%20tolam`)).json())).toEqual(["Tolamagan"]);
    // Noma'lum filtr "all" deb olinadi
    expect(names((await list(`q=${tag}&filter=xyz`)).json())).toEqual(["Tolagan", "Tolamagan"]);
  });

  it("T-414: 200 tadan ko'p qarzdor ham to'liq chiqadi", async () => {
    const many = Array.from({ length: 205 }, (_, i) => ({ id: `${tag}-${i}`, firstName: `Kop ${i}` }));
    await f.prisma.user.createMany({ data: many });
    await f.prisma.studentProfile.createMany({
      data: many.map((u) => ({
        userId: u.id,
        fullName: `${tag} Kop ${u.id}`,
        groupId,
        acceptedAt: new Date(),
      })),
    });
    const rows = (await list(`filter=unpaid&q=${tag} Kop`)).json<PaymentStudentRow[]>();
    await f.prisma.user.deleteMany({ where: { id: { in: many.map((u) => u.id) } } });
    expect(rows).toHaveLength(205);
  });
});
