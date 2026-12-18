import type { BroadcastResult } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForecastService } from "../src/billing/forecast.service";
import { PaymentStudentsService } from "../src/billing/payment-students.service";
import { DashboardService } from "../src/dashboard/dashboard.service";
import { AttentionService } from "../src/insights/attention.service";
import { PaymentStatsService } from "../src/stats/payment-stats.service";
import { StatsService } from "../src/stats/stats.service";
import { AdminStudentsService } from "../src/students/admin-students.service";
import { weeklyFixture } from "./weekly-fixture";

/**
 * BR-S13 (Sanjar 2026-12-18): o'quvchi = qabul qilingan + FAOL guruhda + bloklanmagan.
 * Har sanoqqa bir xil to'plam qo'shiladi; faqat bitta faol o'quvchi sanalishi kerak.
 */
let f: Awaited<ReturnType<typeof weeklyFixture>>;
let active: string;
let archived: string;
let planId: string;
const MONTH = new Date().toISOString().slice(0, 7);

beforeAll(async () => {
  f = await weeklyFixture();
  active = (await f.prisma.group.create({ data: { name: "BR-S13 faol", priceUzs: 400_000 } })).id;
  archived = (await f.prisma.group.create({ data: { name: "BR-S13 arxiv", isActive: false } })).id;
  planId = (await f.prisma.plan.create({ data: { name: "BR-S13", priceUzs: 1, durationDays: 30 } })).id;
});
afterAll(async () => {
  await f.prisma.payment.deleteMany({ where: { planId } });
  await f.prisma.plan.delete({ where: { id: planId } });
  await f.prisma.user.deleteMany({ where: { telegramId: null, student: { groupId: active } } });
  await f.prisma.studentProfile.updateMany({
    where: { groupId: { in: [active, archived] } },
    data: { groupId: null },
  });
  await f.prisma.group.deleteMany({ where: { id: { in: [active, archived] } } });
  await f.cleanup();
});

async function person(groupId: string | null, accepted = true) {
  const s = await f.student(false);
  const data = { groupId, acceptedAt: accepted ? new Date() : null };
  await f.prisma.studentProfile.upsert({
    where: { userId: s.id },
    update: data,
    create: { userId: s.id, ...data },
  });
  return s;
}

async function parentOf(childId: string) {
  const p = await f.student(false);
  await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
  const child = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: childId } });
  await f.prisma.parentLink.create({
    data: { parentId: p.id, studentId: child.id, status: "APPROVED", phone: "998900000013" },
  });
  return p;
}

async function snapshot() {
  const dry = await f.call("POST", "/admin/broadcast", f.teacher, {
    text: "x",
    audience: "all",
    groupId: null,
    dryRun: true,
  });
  const [dash, stats, pay, forecast, attention] = await Promise.all([
    f.app.get(DashboardService).get(),
    f.app.get(StatsService).month(MONTH),
    f.app.get(PaymentStatsService).month(MONTH),
    f.app.get(ForecastService).get(),
    f.app.get(AttentionService).list(),
  ]);
  return { dry: dry.json() as BroadcastResult, dash, stats, pay, forecast, attention };
}

describe("faol o'quvchi: yagona ta'rif (BR-S13)", () => {
  let ids: Record<string, string>;
  let before: Awaited<ReturnType<typeof snapshot>>;
  let after: Awaited<ReturnType<typeof snapshot>>;

  beforeAll(async () => {
    before = await snapshot();
    const ok = await person(active);
    const inArchive = await person(archived);
    const noGroup = await person(null);
    const notAccepted = await person(active, false);
    const blocked = await person(active);
    await f.prisma.user.update({ where: { id: blocked.id }, data: { isBlocked: true } });
    const parent = await parentOf(ok.id);
    const parentOfNoGroup = await parentOf(noGroup.id);
    // Qo'lda kiritilgan (botsiz) faol o'quvchi: sanaladi, lekin e'lon unga bormaydi
    const manual = await f.prisma.user.create({
      data: { firstName: "Q", student: { create: { groupId: active, acceptedAt: new Date() } } },
    });
    // Arxiv guruhdagidan shu oy pul tushgan: kutilganga kirmaydi, alohida ko'rsatiladi
    await f.prisma.payment.create({
      data: { userId: inArchive.id, planId, amountUzs: 123_000, status: "APPROVED", reviewedAt: new Date() },
    });
    ids = {
      ok: ok.id,
      inArchive: inArchive.id,
      noGroup: noGroup.id,
      notAccepted: notAccepted.id,
      blocked: blocked.id,
      parent: parent.id,
      parentOfNoGroup: parentOfNoGroup.id,
      manual: manual.id,
    };
    after = await snapshot();
  });

  it("BR-S13: bosh sahifa va statistikada faqat faol guruhdagi qabul qilinganlar (2: botdagi va qo'lda kiritilgan)", () => {
    expect(after.dash.stats.students - before.dash.stats.students).toBe(2);
    expect(after.stats.students.total - before.stats.students.total).toBe(2);
    expect(after.dash.stats.parentsLinked - before.dash.stats.parentsLinked).toBe(1);
  });

  it("BR-S13: to'lov statistikasi va prognoz: guruhsiz, arxiv, qabul qilinmagan, bloklangan kirmaydi", () => {
    expect(after.pay.now.accepted - before.pay.now.accepted).toBe(2);
    expect(after.pay.now.unpaid - before.pay.now.unpaid).toBe(2);
    expect(after.forecast.unpaid.count - before.forecast.unpaid.count).toBe(2);
    expect(after.forecast.unpaid.sumUzs - before.forecast.unpaid.sumUzs).toBe(800_000);
    expect(after.forecast.noPrice - before.forecast.noPrice).toBe(0);
    expect(after.forecast.receivedUzs - before.forecast.receivedUzs).toBe(0);
    expect(after.forecast.outsideUzs - before.forecast.outsideUzs).toBe(123_000);
  });

  it("BR-S13: e'lon: faol o'quvchi va uning ota-onasi; botsiz alohida sanaladi", () => {
    expect(after.dry.recipients - before.dry.recipients).toBe(3);
    expect(after.dry.offBot - before.dry.offBot).toBe(1);
  });

  it("BR-S13: to'lovlar ro'yxati, qarzdorlar va e'tibor ro'yxatida faqat faol o'quvchi", async () => {
    const unpaid = (await f.app.get(PaymentStudentsService).list("unpaid")).map((r) => r.id);
    expect(unpaid).toContain(ids.ok);
    for (const k of ["inArchive", "noGroup", "notAccepted", "blocked", "parent"])
      expect(unpaid).not.toContain(ids[k]);
    const seen = new Set(after.attention.map((r) => r.userId));
    for (const k of ["inArchive", "noGroup", "notAccepted", "blocked"]) expect(seen.has(ids[k]!)).toBe(false);
  });

  it("BR-S13: guruhsizga qarz eslatmasi bormaydi", async () => {
    const res = await f.call("POST", "/admin/payments/remind", f.teacher, {
      userIds: [ids.ok, ids.noGroup, ids.inArchive],
    });
    expect(res.json()).toMatchObject({ sent: 1, skipped: 2 });
  });

  it("BR-S13: «Guruhga qo'shilmaganlar»: guruhsiz va arxiv guruhdagi, faol guruhdagi emas", async () => {
    const rows = await f.app.get(AdminStudentsService).list("all", undefined, ["none"]);
    const got = new Set(rows.map((r) => r.id));
    expect(got.has(ids.noGroup!)).toBe(true);
    expect(got.has(ids.inArchive!)).toBe(true);
    expect(got.has(ids.ok!)).toBe(false);
  });
});
