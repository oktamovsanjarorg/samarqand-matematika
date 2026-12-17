import type { IncomeForecast } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForecastService } from "../src/billing/forecast.service";
import { FULL_ASSISTANT } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
let groupId: string;
let freeGroupId: string;
beforeAll(async () => {
  f = await weeklyFixture();
  planId = (await f.prisma.plan.create({ data: { name: "Prognoz", priceUzs: 1, durationDays: 30 } })).id;
  groupId = (await f.prisma.group.create({ data: { name: "Prognoz guruhi", priceUzs: 300_000 } })).id;
  freeGroupId = (await f.prisma.group.create({ data: { name: "Prognoz narxsiz guruhi" } })).id;
});
afterAll(async () => {
  await f.prisma.payment.deleteMany({ where: { planId } });
  await f.prisma.subscription.deleteMany({ where: { planId } });
  await f.prisma.plan.delete({ where: { id: planId } });
  await f.prisma.group.deleteMany({ where: { id: { in: [groupId, freeGroupId] } } });
  await f.cleanup();
});

const NOW = new Date("2031-03-10T07:00:00Z");
/** group: "priced" — narxli guruh, "free" — narxsiz guruh, yo'q — guruhsiz (hisobga kirmaydi) */
async function student(opts: { group?: "priced" | "free"; endsAt?: string; paid?: [number, string] }) {
  const s = await f.student(false);
  const group = opts.group === "priced" ? groupId : opts.group === "free" ? freeGroupId : null;
  const data = { acceptedAt: new Date(), accessMode: "AUTO" as const, groupId: group };
  await f.prisma.studentProfile.upsert({
    where: { userId: s.id },
    update: data,
    create: { userId: s.id, ...data },
  });
  if (opts.endsAt)
    await f.prisma.subscription.create({
      data: { userId: s.id, planId, startsAt: new Date("2031-02-01Z"), endsAt: new Date(opts.endsAt) },
    });
  if (opts.paid)
    await f.prisma.payment.create({
      data: {
        userId: s.id,
        planId,
        amountUzs: opts.paid[0],
        status: "APPROVED",
        reviewedAt: new Date(opts.paid[1]),
      },
    });
  return s;
}

describe("kutilayotgan tushum (T-364)", () => {
  it("BR-B11: to'lamagan va shu oy tugaydiganlar (faqat guruhdagilar); narx guruhdan, bo'lmasa oxirgi to'lovdan", async () => {
    const svc = f.app.get(ForecastService);
    const before = await svc.get(NOW);
    await student({ group: "priced" }); // to'lamagan, guruh narxi 300 000
    await student({ group: "free", paid: [250_000, "2031-01-05T09:00:00Z"] }); // oxirgi to'lovi 250 000
    await student({ group: "free" }); // narxi noma'lum
    await student({ paid: [400_000, "2031-01-05T09:00:00Z"] }); // guruhsiz: hisobga kirmaydi
    // shu oy tugaydi
    await student({
      group: "priced",
      endsAt: "2031-03-31T18:59:00Z",
      paid: [300_000, "2031-03-01T09:00:00Z"],
    });
    await student({ group: "priced", endsAt: "2031-03-31T19:00:00Z" }); // Toshkentda 1-aprel: kirmaydi
    const blocked = await student({ group: "priced" });
    await f.prisma.user.update({ where: { id: blocked.id }, data: { isBlocked: true } });
    const after = await svc.get(NOW);
    const diff = (a: { count: number; sumUzs: number }, b: typeof a) => [
      a.count - b.count,
      a.sumUzs - b.sumUzs,
    ];
    expect(diff(after.unpaid, before.unpaid)).toEqual([3, 550_000]);
    expect(diff(after.due, before.due)).toEqual([1, 300_000]);
    expect(after.receivedUzs - before.receivedUzs).toBe(300_000);
    expect(after.noPrice - before.noPrice).toBe(1);
  });

  it("ruxsat yo'q: faqat ustozga (BR-B05)", async () => {
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    const get = (h: Record<string, string>) => f.call("GET", "/admin/income/forecast", h);
    expect((await get(helper.headers)).statusCode).toBe(403);
    expect((await get((await f.student()).headers)).statusCode).toBe(403);
    expect((await get({})).statusCode).toBe(401);
    const ok = await get(f.teacher);
    expect(ok.statusCode).toBe(200);
    expect((ok.json() as IncomeForecast).unpaid.count).toBeGreaterThanOrEqual(0);
  });
});
