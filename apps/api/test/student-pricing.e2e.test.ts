import type { GroupPaidRow, PaymentStudentRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForecastService } from "../src/billing/forecast.service";
import { FULL_ASSISTANT } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let groupId: string;
beforeAll(async () => {
  f = await weeklyFixture();
  groupId = (await f.prisma.group.create({ data: { name: "Chegirma guruhi", priceUzs: 400_000 } })).id;
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: groupId } });
  await f.cleanup();
});

/** Guruhdagi qabul qilingan, to'lamagan o'quvchi */
async function member() {
  const s = await f.student(false);
  const data = { acceptedAt: new Date(), accessMode: "AUTO" as const, groupId };
  await f.prisma.studentProfile.upsert({
    where: { userId: s.id },
    update: data,
    create: { userId: s.id, ...data },
  });
  return s;
}
const pricing = (id: string, body: object, h = f.teacher) =>
  f.call("PUT", `/admin/students/${id}/pricing`, h, body);
const NO = { discountPct: null, discountUzs: null };

describe("to'lov rejimi: bepul va chegirma (T-398)", () => {
  it("BR-B12: bepul o'quvchi qarzdor emas, eslatma va prognozga kirmaydi, statistikada alohida", async () => {
    const svc = f.app.get(ForecastService);
    const s = await member();
    const before = await svc.get();
    expect((await pricing(s.id, { free: true, ...NO })).statusCode).toBe(204);
    const after = await svc.get();
    expect(after.unpaid.count - before.unpaid.count).toBe(-1);
    expect(after.unpaid.sumUzs - before.unpaid.sumUzs).toBe(-400_000);

    const unpaid = (await f.call("GET", "/admin/payments/students?filter=unpaid", f.teacher)).json();
    expect((unpaid as PaymentStudentRow[]).some((r) => r.id === s.id)).toBe(false);
    const all = (await f.call("GET", "/admin/payments/students?filter=all", f.teacher)).json();
    const row = (all as PaymentStudentRow[]).find((r) => r.id === s.id);
    expect(row).toMatchObject({ free: true, discount: null, priceUzs: null });

    const remind = await f.call("POST", "/admin/payments/remind", f.teacher, { userIds: [s.id] });
    expect(remind.json()).toMatchObject({ sent: 0, skipped: 1 });
    const paid = (await f.call("GET", `/admin/groups/${groupId}/payments`, f.teacher)).json();
    expect((paid as GroupPaidRow[]).find((r) => r.userId === s.id)).toMatchObject({ free: true });
    const stats = await f.call("GET", "/admin/stats/payments?month=2026-12", f.teacher);
    expect((stats.json() as { now: { free: number } }).now.free).toBeGreaterThanOrEqual(1);

    // Qayta to'liq narxga: yana qarzdor
    expect((await pricing(s.id, { free: false, ...NO })).statusCode).toBe(204);
    expect((await svc.get()).unpaid.count).toBe(before.unpaid.count);
  });

  it("BR-B12: chegirmali o'quvchining oylik narxi foiz yoki summa bilan hisoblanadi", async () => {
    const svc = f.app.get(ForecastService);
    const a = await member();
    const b = await member();
    const before = await svc.get();
    await pricing(a.id, { free: false, discountPct: 25, discountUzs: null });
    await pricing(b.id, { free: false, discountPct: null, discountUzs: 150_000 });
    const after = await svc.get();
    // 400 000 → 300 000 va 250 000: jami 250 000 kamaydi
    expect(after.unpaid.sumUzs - before.unpaid.sumUzs).toBe(-250_000);
    const card = (await f.call("GET", `/admin/students/${a.id}`, f.teacher)).json();
    expect(card).toMatchObject({ priceUzs: 300_000, student: { discount: { pct: 25, uzs: null } } });
    const paid = (await f.call("GET", `/admin/groups/${groupId}/payments`, f.teacher)).json();
    expect((paid as GroupPaidRow[]).find((r) => r.userId === b.id)?.priceUzs).toBe(250_000);
  });

  it("noto'g'ri qiymat 400, ruxsat yo'q: faqat ustoz (BR-B05)", async () => {
    const s = await member();
    expect((await pricing(s.id, { free: false, discountPct: 20, discountUzs: 10_000 })).statusCode).toBe(400);
    expect((await pricing(s.id, { free: false, discountPct: 100, discountUzs: null })).statusCode).toBe(400);
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    expect((await pricing(s.id, { free: true, ...NO }, helper.headers)).statusCode).toBe(403);
    expect((await pricing(s.id, { free: true, ...NO }, (await f.student()).headers)).statusCode).toBe(403);
    expect((await pricing(s.id, { free: true, ...NO }, { authorization: "" })).statusCode).toBe(401);
    expect((await pricing("yoq", { free: true, ...NO })).statusCode).toBe(404);
  });
});
