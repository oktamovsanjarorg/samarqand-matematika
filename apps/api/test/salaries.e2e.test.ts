import type { IncomeMonth, SalaryMonth, SalaryPaid } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
// Boshqa testlar bilan to'qnashmasin: uzoq kelajakdagi oy
const month = "2031-07";

beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.staffSalary.deleteMany({ where: { month } });
  await f.cleanup();
});

async function assistant() {
  const a = await f.student(false);
  await f.prisma.user.update({
    where: { id: a.id },
    data: { role: "ASSISTANT", permissions: ["PAYMENTS", "STUDENTS"] },
  });
  return a;
}

describe("t1218: yordamchilar oyligi", () => {
  it("t1218: faqat ustozda: yordamchi va o'quvchiga 403", async () => {
    const a = await assistant();
    const s = await f.student(false);
    for (const headers of [a.headers, s.headers]) {
      expect((await f.call("GET", `/admin/salaries?month=${month}`, headers)).statusCode).toBe(403);
      const pay = await f.call("POST", "/admin/salaries", headers, { staffId: a.id, month, amountUzs: 5000 });
      expect(pay.statusCode).toBe(403);
      expect(
        (await f.call("PUT", `/admin/staff/${a.id}/salary`, headers, { salaryUzs: 5000 })).statusCode,
      ).toBe(403);
      expect((await f.call("GET", `/admin/staff/${a.id}/salaries`, headers)).statusCode).toBe(403);
    }
  });

  it("t1218: belgilangan oylik, oy bo'yicha chiqarish (bir marta), tushumdan ayriladi, bekor qilish", async () => {
    const a = await assistant();
    const set = await f.call("PUT", `/admin/staff/${a.id}/salary`, f.teacher, { salaryUzs: 2_000_000 });
    expect(set.statusCode).toBe(204);
    const before = (await f.call("GET", `/admin/salaries?month=${month}`, f.teacher)).json<SalaryMonth>();
    const row = before.rows.find((r) => r.staffId === a.id);
    expect(row).toMatchObject({ salaryUzs: 2_000_000, active: true, paid: null });
    expect(before.dueUzs).toBeGreaterThanOrEqual(2_000_000);

    const body = { staffId: a.id, month, amountUzs: 1_800_000, note: "Avans ayrildi" };
    const pay = await f.call("POST", "/admin/salaries", f.teacher, body);
    expect(pay.statusCode).toBe(201);
    expect((await f.call("POST", "/admin/salaries", f.teacher, body)).statusCode).toBe(409);

    const after = (await f.call("GET", `/admin/salaries?month=${month}`, f.teacher)).json<SalaryMonth>();
    expect(after.rows.find((r) => r.staffId === a.id)?.paid).toMatchObject({ amountUzs: 1_800_000 });
    expect(after.paidUzs).toBe(1_800_000);
    const income = (await f.call("GET", `/admin/income?month=${month}`, f.teacher)).json<IncomeMonth>();
    expect(income.salariesUzs).toBe(1_800_000);
    const history = (await f.call("GET", `/admin/staff/${a.id}/salaries`, f.teacher)).json<SalaryPaid[]>();
    expect(history.map((h) => h.month)).toEqual([month]);

    const id = pay.json<SalaryPaid>().id;
    expect((await f.call("DELETE", `/admin/salaries/${id}`, f.teacher)).statusCode).toBe(204);
    const cleared = (await f.call("GET", `/admin/income?month=${month}`, f.teacher)).json<IncomeMonth>();
    expect(cleared.salariesUzs).toBe(0);
  });

  it("t1218: o'quvchiga oylik yozilmaydi (404), noto'g'ri summa 400", async () => {
    const s = await f.student(false);
    const res = await f.call("POST", "/admin/salaries", f.teacher, { staffId: s.id, month, amountUzs: 5000 });
    expect(res.statusCode).toBe(404);
    const a = await assistant();
    const bad = await f.call("POST", "/admin/salaries", f.teacher, { staffId: a.id, month, amountUzs: 10 });
    expect(bad.statusCode).toBe(400);
  });
});
