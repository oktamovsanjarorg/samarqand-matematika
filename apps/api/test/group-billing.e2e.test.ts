import {
  formatSum,
  type AdminGroupDetail,
  type AdminStudentCard,
  type BillingView,
  type CashQuote,
  type MyPayment,
} from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FULL_ASSISTANT } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
const groups: string[] = [];

beforeAll(async () => {
  f = await weeklyFixture();
  planId = (
    await f.prisma.plan.create({ data: { name: `Tur ${Date.now()}`, priceUzs: 200_000, durationDays: 30 } })
  ).id;
});
afterAll(async () => {
  await f.cleanup();
  await f.prisma.group.deleteMany({ where: { id: { in: groups } } });
  await f.prisma.plan.delete({ where: { id: planId } });
});

const billing = (id: string, body: object, h: Record<string, string> = f.teacher) =>
  f.call("PUT", `/admin/groups/${id}/billing`, h, body);

/** Guruh to'lov turi bilan va unda yangi qabul qilingan o'quvchi */
async function setup(body?: object) {
  const g = await f.prisma.group.create({ data: { name: `Tur guruhi ${Date.now()}${groups.length}` } });
  groups.push(g.id);
  if (body) expect((await billing(g.id, body)).statusCode).toBe(200);
  const s = await f.student(false);
  await f.prisma.studentProfile.upsert({
    where: { userId: s.id },
    update: { groupId: g.id, acceptedAt: new Date(), accessMode: "AUTO" },
    create: { userId: s.id, groupId: g.id, acceptedAt: new Date(), accessMode: "AUTO" },
  });
  return { g, s };
}

const pay = (userId: string) =>
  f.call("POST", `/admin/students/${userId}/cash-payments`, f.teacher, { planId });
const card = async (id: string) =>
  (await f.call("GET", `/admin/students/${id}`, f.teacher)).json<AdminStudentCard>();
const unpaidIds = async () =>
  (await f.call("GET", "/admin/students?filter=unpaid", f.teacher)).json<{ id: string }[]>().map((r) => r.id);
/** Toshkent bo'yicha "YYYY-MM-DD" */
const day = (iso: string | null) =>
  new Date(new Date(iso ?? 0).getTime() + 5 * 3600_000).toISOString().slice(0, 10);

describe("guruh to'lov turi: sozlash (t1218, BR-B05)", () => {
  it("standart ROLLING; ustoz o'zgartiradi, ro'yxatda ko'rinadi, auditda; keraksiz maydon tozalanadi", async () => {
    const { g } = await setup();
    const list = (await f.call("GET", "/admin/groups", f.teacher)).json<AdminGroupDetail[]>();
    expect(list.find((x) => x.id === g.id)?.billing).toEqual({
      mode: "ROLLING",
      billingDay: null,
      termEndsAt: null,
    });
    const set = await billing(g.id, { mode: "CALENDAR", billingDay: 10, termEndsAt: "2027-03-01" });
    expect(set.json<AdminGroupDetail>().billing).toEqual({
      mode: "CALENDAR",
      billingDay: 10,
      termEndsAt: null,
    });
    const term = await billing(g.id, { mode: "TERM", billingDay: 5, termEndsAt: "2027-03-01" });
    expect(term.json<AdminGroupDetail>().billing).toEqual({
      mode: "TERM",
      billingDay: null,
      termEndsAt: "2027-03-01",
    });
    expect(await f.prisma.auditLog.count({ where: { action: "group.billing", entityId: g.id } })).toBe(2);
  });

  it("noto'g'ri qiymat 400, yo'q guruh 404", async () => {
    const { g } = await setup();
    expect((await billing(g.id, { mode: "CALENDAR", billingDay: null, termEndsAt: null })).statusCode).toBe(
      400,
    );
    expect((await billing(g.id, { mode: "CALENDAR", billingDay: 31, termEndsAt: null })).statusCode).toBe(
      400,
    );
    expect((await billing(g.id, { mode: "TERM", billingDay: null, termEndsAt: null })).statusCode).toBe(400);
    expect((await billing("yoq", { mode: "ROLLING", billingDay: null, termEndsAt: null })).statusCode).toBe(
      404,
    );
  });

  it("ruxsat yo'q: yordamchi (hamma huquq bilan ham), o'quvchi va kirmagan odam", async () => {
    const { g } = await setup();
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    const pupil = await f.student();
    const body = { mode: "ROLLING", billingDay: null, termEndsAt: null };
    expect((await billing(g.id, body, helper.headers)).statusCode).toBe(403);
    expect((await billing(g.id, body, pupil.headers)).statusCode).toBe(403);
    expect((await billing(g.id, body, {})).statusCode).toBe(401);
  });
});

describe("to'lov turi bo'yicha muddat va qarz (t1218, BR-B03)", () => {
  it("ROLLING: to'lagan sanadan +30 kun; to'laguncha qarzdor, keyin emas (mavjud xatti-harakat)", async () => {
    const { s } = await setup();
    expect(await unpaidIds()).toContain(s.id);
    await pay(s.id);
    const c = await card(s.id);
    expect(c.billingMode).toBe("ROLLING");
    expect(Math.round((new Date(c.paidUntil ?? 0).getTime() - Date.now()) / 86_400_000)).toBe(30);
    expect(await unpaidIds()).not.toContain(s.id);
  });

  it("CALENDAR: muddat oyning N-sanasiga tushadi; keyingi to'lov keyingi oyning shu sanasigacha", async () => {
    const { s } = await setup({ mode: "CALENDAR", billingDay: 10, termEndsAt: null });
    await pay(s.id);
    const first = (await card(s.id)).paidUntil;
    expect(day(first).slice(8)).toBe("10");
    expect(new Date(first ?? 0).getTime()).toBeGreaterThan(Date.now());
    await pay(s.id);
    const second = (await card(s.id)).paidUntil;
    const [y, m] = day(first).split("-").map(Number);
    const next = m === 12 ? `${(y ?? 0) + 1}-01-10` : `${y}-${String((m ?? 0) + 1).padStart(2, "0")}-10`;
    expect(day(second)).toBe(next);
    expect((await card(s.id)).billingMode).toBe("CALENDAR");
  });

  it("CALENDAR: muddati o'tgan o'quvchi qarzdor; to'lagach qarzdan chiqadi", async () => {
    const { s } = await setup({ mode: "CALENDAR", billingDay: 10, termEndsAt: null });
    await pay(s.id);
    await f.prisma.subscription.updateMany({
      where: { userId: s.id },
      data: { endsAt: new Date(Date.now() - 1000) },
    });
    expect(await unpaidIds()).toContain(s.id);
    await pay(s.id);
    expect(await unpaidIds()).not.toContain(s.id);
  });

  it("TERM: hamma umumiy sanagacha to'laydi; sana o'tgan bo'lsa oddiy davr", async () => {
    const until = new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10);
    const { s } = await setup({ mode: "TERM", billingDay: null, termEndsAt: until });
    await pay(s.id);
    expect(day((await card(s.id)).paidUntil)).toBe(until);
    const { s: late } = await setup({ mode: "TERM", billingDay: null, termEndsAt: "2020-01-01" });
    await pay(late.id);
    expect(
      Math.round((new Date((await card(late.id)).paidUntil ?? 0).getTime() - Date.now()) / 86_400_000),
    ).toBe(30);
  });

  it("guruhsiz o'quvchi ROLLING bo'yicha", async () => {
    const s = await f.student(false);
    await f.prisma.studentProfile.upsert({
      where: { userId: s.id },
      update: { acceptedAt: new Date() },
      create: { userId: s.id, acceptedAt: new Date() },
    });
    await pay(s.id);
    expect((await card(s.id)).billingMode).toBe("ROLLING");
  });
});

describe("to'langan sanani tahrirlash (t1218)", () => {
  const edit = (id: string, body: object, h: Record<string, string> = f.teacher) =>
    f.call("PUT", `/admin/students/${id}/paid-until`, h, body);
  const date = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

  it("ROLLING: sana sabab bilan o'zgaradi, auditga eski va yangi sana yoziladi; qarz shunga qarab", async () => {
    const { s } = await setup();
    await pay(s.id);
    await pay(s.id);
    const res = await edit(s.id, { date: date(5), reason: "Taʼtil: ikki hafta" });
    expect(res.statusCode).toBe(204);
    expect(day((await card(s.id)).paidUntil)).toBe(date(5));
    const log = await f.prisma.auditLog.findFirstOrThrow({
      where: { action: "student.paidUntil", entityId: s.id },
    });
    expect(log.data).toMatchObject({ reason: "Taʼtil: ikki hafta" });
    // uzaytirish ham mumkin
    await edit(s.id, { date: date(60), reason: "Oldindan toʻlagan" });
    expect(day((await card(s.id)).paidUntil)).toBe(date(60));
    // o'tgan sana: qarzdor
    await edit(s.id, { date: date(-3), reason: "Toʻlov qaytarildi" });
    expect(await unpaidIds()).toContain(s.id);
  });

  it("sabab yo'q, noto'g'ri sana, obuna yo'q va boshqa tur: rad", async () => {
    const { s } = await setup();
    expect((await edit(s.id, { date: date(5), reason: "Sabab bor" })).statusCode).toBe(400);
    await pay(s.id);
    expect((await edit(s.id, { date: date(5), reason: "" })).statusCode).toBe(400);
    expect((await edit(s.id, { date: "5-yanvar", reason: "Sabab bor" })).statusCode).toBe(400);
    expect((await edit(s.id, { date: date(900), reason: "Juda uzoq" })).statusCode).toBe(400);
    const { s: cal } = await setup({ mode: "CALENDAR", billingDay: 10, termEndsAt: null });
    await pay(cal.id);
    expect((await edit(cal.id, { date: date(5), reason: "Sabab bor" })).statusCode).toBe(400);
    expect((await edit("yoq", { date: date(5), reason: "Sabab bor" })).statusCode).toBe(404);
  });

  it("ruxsat yo'q: yordamchi (hamma huquq bilan ham), o'quvchi va kirmagan odam", async () => {
    const { s } = await setup();
    await pay(s.id);
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    const body = { date: date(5), reason: "Sabab bor" };
    expect((await edit(s.id, body, helper.headers)).statusCode).toBe(403);
    expect((await edit(s.id, body, s.headers)).statusCode).toBe(403);
    expect((await edit(s.id, body, {})).statusCode).toBe(401);
    expect(await f.prisma.auditLog.count({ where: { action: "student.paidUntil", entityId: s.id } })).toBe(0);
  });
});

describe("naqd oynasidagi hisob (BR-B13)", () => {
  const quote = (id: string, h: Record<string, string> = f.teacher, plan = planId) =>
    f.call("GET", `/admin/students/${id}/cash-quote?planId=${plan}`, h);

  it("CALENDAR: ko'rsatilgan sana yozilgan sana bilan bir xil; qisman davr narxi ilovada ham; keyingisi to'liq", async () => {
    const { g, s } = await setup();
    await pay(s.id);
    await billing(g.id, { mode: "CALENDAR", billingDay: 28, termEndsAt: null });
    // Obuna 28-sanadan 10 kun oldin tugaydi
    const end = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 18, 7));
    await f.prisma.subscription.updateMany({ where: { userId: s.id }, data: { endsAt: end } });
    const q = (await quote(s.id)).json<CashQuote>();
    expect(q).toMatchObject({ mode: "CALENDAR", partialDays: 10, fullUzs: 200_000 });
    expect(q.amountUzs).toBeLessThan(75_000);
    const view = (await f.call("GET", "/billing", s.headers)).json<BillingView>();
    expect(view.plans.find((p) => p.id === planId)?.priceUzs).toBe(q.amountUzs);
    // T-414: ustozga boradigan xabarda ham chekdagi summa, tarif narxi emas
    const sent = await f.app.inject({
      method: "POST",
      url: `/api/billing/payments?planId=${planId}`,
      headers: { ...s.headers, "content-type": "image/png" },
      payload: Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(32)]),
    });
    expect(sent.json<MyPayment>().amountUzs).toBe(q.amountUzs);
    const note = f.messagesTo(f.teacherTg).at(-1) ?? "";
    expect(note).toContain(`${formatSum(q.amountUzs)} soʻm`);
    expect(note).not.toContain(formatSum(200_000));
    await f.prisma.payment.delete({ where: { id: sent.json<MyPayment>().id } });
    await pay(s.id);
    expect((await card(s.id)).paidUntil).toBe(q.endsAt);
    expect((await quote(s.id)).json<CashQuote>()).toMatchObject({ partialDays: null, amountUzs: 200_000 });
  });

  it("ROLLING: guruh narxi, +30 kun; yo'q o'quvchi yoki tarif 404", async () => {
    const { g, s } = await setup();
    await f.prisma.group.update({ where: { id: g.id }, data: { priceUzs: 150_000 } });
    const q = (await quote(s.id)).json<CashQuote>();
    expect(q).toMatchObject({ mode: "ROLLING", amountUzs: 150_000, partialDays: null });
    expect(Math.round((new Date(q.endsAt).getTime() - Date.now()) / 86_400_000)).toBe(30);
    expect((await quote("yoq")).statusCode).toBe(404);
    expect((await quote(s.id, f.teacher, "yoq")).statusCode).toBe(404);
  });

  it("ruxsat yo'q: to'lov huquqisiz yordamchi, o'quvchi 403, kirmagan odam 401", async () => {
    const { s } = await setup();
    const helper = await f.student(false);
    await f.prisma.user.update({
      where: { id: helper.id },
      data: { role: "ASSISTANT", permissions: ["STUDENTS"] },
    });
    expect((await quote(s.id, helper.headers)).statusCode).toBe(403);
    expect((await quote(s.id, s.headers)).statusCode).toBe(403);
    expect((await quote(s.id, {})).statusCode).toBe(401);
  });
});
