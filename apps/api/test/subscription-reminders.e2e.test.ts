import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isRemindTime, SubscriptionReminders } from "../src/billing/subscription-reminders";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
const DAY = 86_400_000;

beforeAll(async () => {
  f = await weeklyFixture();
  planId = (
    await f.prisma.plan.create({ data: { name: `Eslatma ${Date.now()}`, priceUzs: 1, durationDays: 30 } })
  ).id;
});
afterAll(async () => {
  await f.cleanup();
  await f.prisma.plan.delete({ where: { id: planId } });
});

const now = new Date();
const tick = (at = now) => f.app.get(SubscriptionReminders).tick(at);
const sub = (userId: string, endsInMs: number, reminderStage = 0) =>
  f.prisma.subscription.create({
    data: {
      userId,
      planId,
      startsAt: new Date(now.getTime() + endsInMs - 30 * DAY),
      endsAt: new Date(now.getTime() + endsInMs),
      reminderStage,
    },
  });

async function parentOf(childId: string) {
  const p = await f.student(false);
  await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
  const child = await f.prisma.studentProfile.upsert({
    where: { userId: childId },
    update: { fullName: "Obuna Egasi" },
    create: { userId: childId, fullName: "Obuna Egasi" },
  });
  await f.prisma.parentLink.create({
    data: { parentId: p.id, studentId: child.id, status: "APPROVED", phone: "998900000000" },
  });
  return p;
}

describe("Obuna tugashi eslatmasi (T-090, T-230)", () => {
  it("BR-B06: 3 kun qolganda va tugaganda o'quvchi va ota-onaga bir martadan", async () => {
    const s = await f.pupil();
    const p = await parentOf(s.id);
    await sub(s.id, 2 * DAY);
    await tick();
    await tick();
    expect(f.messagesTo(s.telegramId)).toEqual([
      expect.stringMatching(/^<b>Toʻlov .+ tugaydi<\/b>\n\d+-\S+gacha toʻlangan\./),
    ]);
    expect(f.buttonsTo(s.telegramId)[0]).toMatchObject({ url: "https://miniapp.test/billing", webApp: true });
    expect(f.messagesTo(p.telegramId)).toEqual([expect.stringContaining("\n<b>Obuna Egasi</b>, ")]);
    // T-122: ota-onaga farzandning to'lov sahifasiga tugma
    const { id: studentId } = await f.prisma.studentProfile.findUniqueOrThrow({
      where: { userId: s.id },
      select: { id: true },
    });
    expect(f.buttonsTo(p.telegramId)[0]).toMatchObject({
      text: "Qanday toʻlash",
      url: `https://miniapp.test/children/${studentId}/billing`,
      webApp: true,
    });

    await tick(new Date(now.getTime() + 2 * DAY + 60_000));
    await tick(new Date(now.getTime() + 2 * DAY + 120_000));
    expect(f.messagesTo(s.telegramId)[1]).toContain("Toʻlov muddati tugadi");
    expect(f.messagesTo(s.telegramId)).toHaveLength(2);
    // T-230: tugaganda ota-onaga ham, to'lov sahifasi tugmasi bilan
    expect(f.messagesTo(p.telegramId)).toHaveLength(2);
    expect(f.messagesTo(p.telegramId)[1]).toContain("Toʻlov muddati tugadi</b>\n<b>Obuna Egasi</b>");
    expect(f.buttonsTo(p.telegramId)[1]).toMatchObject({ text: "Qanday toʻlash" });
  });

  it("BR-B06, T-230: tugaganiga 3 kun bo'lib to'lanmasa o'quvchi va ota-onaga yana bir marta", async () => {
    const s = await f.pupil();
    const p = await parentOf(s.id);
    await sub(s.id, -3 * DAY - 60_000, 2);
    await tick();
    await tick();
    expect(f.messagesTo(s.telegramId)).toEqual([
      expect.stringContaining("Toʻlov muddati 3 kun oldin tugagan"),
    ]);
    expect(f.messagesTo(p.telegramId)).toEqual([
      expect.stringContaining("3 kun oldin tugagan</b>\n<b>Obuna Egasi</b>"),
    ]);
    expect(f.buttonsTo(s.telegramId)[0]).toMatchObject({ url: "https://miniapp.test/billing" });

    // To'lagan (yangi obuna) o'quvchiga eslatma yo'q
    const paid = await f.pupil();
    await sub(paid.id, -3 * DAY - 60_000, 2);
    await sub(paid.id, 27 * DAY);
    await tick();
    expect(f.messagesTo(paid.telegramId)).toEqual([]);
  });

  it("BR-B06, T-414: kechasi yuborilmaydi; kalendar oyda 00:00 da tugagani ertalab 9 da bir marta boradi", async () => {
    const s = await f.pupil();
    const p = await parentOf(s.id);
    const x = await sub(s.id, 0);
    // 28-yanvar 00:00 (Toshkent)
    const endsAt = new Date("2027-01-27T19:00:00Z");
    await f.prisma.subscription.update({ where: { id: x.id }, data: { endsAt } });
    const run = (h: number) =>
      f.app.get(SubscriptionReminders).run(new Date(endsAt.getTime() + h * 3_600_000));
    for (const h of [-72, -64, 0, 8.9]) await run(h);
    expect([...f.messagesTo(s.telegramId), ...f.messagesTo(p.telegramId)]).toEqual([]);
    await run(-63);
    expect(f.messagesTo(s.telegramId)).toEqual([expect.stringContaining("3 kundan keyin tugaydi")]);
    for (const h of [0, 9, 9.1]) await run(h);
    expect(f.messagesTo(s.telegramId)).toHaveLength(2);
    expect(f.messagesTo(p.telegramId)[1]).toContain("Toʻlov muddati tugadi");
    expect([8.99, 9, 20.99, 21].map((h) => isRemindTime(new Date(endsAt.getTime() + h * 3_600_000)))).toEqual(
      [false, true, true, false],
    );
  });

  it("BR-B13: kalendar oyli guruhda eslatma qolgan kunlar narxini va sanani aytadi; oddiy guruhda oylik narx", async () => {
    // 10-yanvar 13:00 (Toshkent) da tugaydi, guruh 28-sanagacha: 18 kun
    const endsAt = new Date("2027-01-10T08:00:00Z");
    const texts: string[] = [];
    for (const g of [{ billingMode: "CALENDAR", billingDay: 28 }, { billingMode: "ROLLING" }] as const) {
      const s = await f.pupil();
      const { groupId } = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
      const group = await f.prisma.group.create({
        data: { name: `Kun ${Date.now()}`, priceUzs: 500_000, ...g },
      });
      await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { groupId: group.id } });
      const x = await sub(s.id, 0);
      await f.prisma.subscription.update({ where: { id: x.id }, data: { endsAt } });
      await tick(new Date(endsAt.getTime() - 2 * DAY));
      texts.push(...f.messagesTo(s.telegramId));
      await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { groupId } });
      await f.prisma.group.delete({ where: { id: group.id } });
    }
    expect(texts).toEqual([
      expect.stringMatching(/Keyingi toʻlov \(28-yanvargacha\): 290\s000 soʻm$/),
      expect.stringMatching(/Keyingi oy: 500\s000 soʻm$/),
    ]);
  });

  it("BR-B06: uzaytirilgan obuna, tekshirilayotgan chek va FREE rejimda eslatma yo'q", async () => {
    const renewed = await f.pupil();
    await sub(renewed.id, 2 * DAY);
    await sub(renewed.id, 32 * DAY);

    const pending = await f.pupil();
    await sub(pending.id, DAY);
    await f.prisma.payment.create({ data: { userId: pending.id, planId, amountUzs: 1 } });

    const free = await f.pupil(true);
    await sub(free.id, DAY);

    await tick();
    for (const u of [renewed, pending, free]) expect(f.messagesTo(u.telegramId)).toEqual([]);
  });

  it("bir kundan oldin tugagan obuna uchun xabar ketmaydi", async () => {
    const s = await f.pupil();
    await sub(s.id, -2 * DAY, 1);
    await tick();
    expect(f.messagesTo(s.telegramId)).toEqual([]);
  });
});
