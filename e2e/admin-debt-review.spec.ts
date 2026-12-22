import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@samarqand/db";
import { createStudent, loginAdmin } from "./api";
import { violations } from "./axe";
import { E2E_PREFIX } from "./telegram";

const DAY = 86_400_000;
const ago = (n: number) => new Date(Date.now() - n * DAY);

/** Uzoq qarzdorlar: obunasi `days` kun oldin tugagan; `came`: shuncha kun oldin darsga kelgan */
async function seed(
  request: Parameters<typeof createStudent>[0],
  stamp: string,
  people: { name: string; days: number; came: number | null }[],
) {
  const made: ((typeof people)[number] & { tg: number })[] = [];
  for (const p of people)
    made.push({ ...p, tg: (await createStudent(request, { fullName: p.name, phone: "998901112281" })).tg });
  const prisma = new PrismaClient();
  try {
    const g = await prisma.group.create({
      data: { name: `${E2E_PREFIX}Uzoq ${stamp}`, priceUzs: 300_000 },
    });
    const plan = await prisma.plan.create({
      data: { name: `${E2E_PREFIX}Uzoq ${stamp}`, priceUzs: 300_000, durationDays: 30 },
    });
    for (const p of made) {
      const u = await prisma.user.update({
        where: { telegramId: BigInt(p.tg) },
        data: {
          student: { update: { groupId: g.id, acceptedAt: ago(p.days + 30) } },
          subscriptions: { create: { planId: plan.id, startsAt: ago(p.days + 30), endsAt: ago(p.days) } },
        },
      });
      if (p.came !== null)
        await prisma.attendance.create({
          data: {
            userId: u.id,
            groupId: g.id,
            status: "PRESENT",
            date: new Date(ago(p.came).toISOString().slice(0, 10)),
          },
        });
    }
  } finally {
    await prisma.$disconnect();
  }
}

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

test("T-406, BR-B14: uzoq qarzdorlar ko'rib chiqiladi: «Hali o'qiyapti», birga arxivlash va qaytarish", async ({
  page,
  request,
}) => {
  const stamp = letters();
  const [gone, never, attends] = [`Ketgan Anvar${stamp}`, `Yoqolgan Botir${stamp}`, `Kelgan Davron${stamp}`];
  await seed(request, stamp, [
    { name: gone, days: 82, came: 45 },
    { name: never, days: 51, came: null },
    { name: attends, days: 112, came: 3 },
  ]);
  await page.setViewportSize({ width: 360, height: 800 });
  await loginAdmin(page, request, "payments");
  await page.getByTestId("long-debtors").click();
  await expect(page.getByRole("heading", { name: "Uzoq qarzdorlar" })).toBeVisible();

  const row = (name: string) => page.getByTestId("review-student").filter({ hasText: name });
  await expect(row(gone)).toContainText("82 kun oʻtgan");
  await expect(row(gone)).toContainText("Oxirgi kelgani:");
  await expect(row(never)).toContainText("Davomatda kelgani yoʻq");
  await expect(row(attends)).toContainText("30 kunda 1 marta");
  await expect(row(gone).getByRole("link", { name: /qoʻngʻiroq/ })).toHaveAttribute("href", /^tel:/);

  // Bir nechtasini belgilab: kelayotgan o'quvchi haqida ogohlantiriladi
  for (const n of [gone, never, attends]) await row(n).getByRole("checkbox").check();
  await expect(page.getByTestId("review-actions")).toContainText("3 oʻquvchi belgilandi");
  expect(await noSideScroll(page)).toBe(true);
  expect(await violations(page, "/payments/review")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/admin-debt-review.png" });
  await page.getByRole("button", { name: "Arxivlash", exact: true }).click();
  const sheet = page.getByTestId("archive-sheet");
  await expect(sheet).toContainText("Shulardan 1 nafari");
  await sheet.getByRole("button", { name: "Bekor qilish" }).click();

  // "Hali o'qiyapti": bu ro'yxatdan chiqadi, qarzdorlarda qoladi
  await row(gone).getByRole("checkbox").uncheck();
  await row(never).getByRole("checkbox").uncheck();
  await page.getByRole("button", { name: "Hali oʻqiyapti" }).click();
  await expect(row(attends)).toHaveCount(0);
  await expect(page.getByTestId("review-actions")).toHaveCount(0);

  // Arxivlash va darhol qaytarish
  await row(gone).getByRole("checkbox").check();
  await row(never).getByRole("checkbox").check();
  await page.getByRole("button", { name: "Arxivlash", exact: true }).click();
  await sheet.getByRole("button", { name: "Oʻqishni tugatgan" }).click();
  await expect(sheet.getByTestId("archive-ask")).toContainText("2 oʻquvchi guruhidan chiqadi");
  // Tanlangan sabab rangi almashib bo'lsin: axe oraliq rangni o'lchamasin
  await sheet.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => null))),
  );
  expect(await violations(page, "/payments/review")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/admin-debt-review-sheet.png" });
  await sheet.getByRole("button", { name: "2 oʻquvchini arxivlash" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(row(gone)).toHaveCount(0);
  await page.getByTestId("notice").getByRole("button", { name: "Qaytarish" }).click();
  await expect(row(gone)).toBeVisible();
  await expect(row(never)).toBeVisible();
  // Oldingi tanlov tozalangan: oyna o'zi ochilib qolmaydi
  await expect(page.getByTestId("review-actions")).toHaveCount(0);
});

test("T-406, BR-S14: qarzdor qatoridan va kartadan arxivlash, arxiv ro'yxati, tiklash", async ({
  page,
  request,
}) => {
  const stamp = letters();
  const [gone, other] = [`Ketgan Anvar${stamp}`, `Yoqolgan Botir${stamp}`];
  await seed(request, stamp, [
    { name: gone, days: 82, came: 45 },
    { name: other, days: 51, came: null },
  ]);
  await page.setViewportSize({ width: 412, height: 860 });
  const sheet = page.getByTestId("archive-sheet");
  await loginAdmin(page, request, "payments?filter=unpaid");
  await page.getByLabel("Oʻquvchini qidirish").fill(stamp);
  const pay = page.getByTestId("pay-student");
  await expect(pay).toHaveCount(2);
  await page.getByRole("button", { name: `${gone}: belgilash` }).click();
  await page.getByTestId("debtor").getByRole("button", { name: "Endi oʻqimaydi: arxivlash" }).click();
  await sheet.getByRole("button", { name: "Arxivlash", exact: true }).click();
  await expect(pay).toHaveCount(1);

  // Arxiv ro'yxati, karta va tiklash
  await page.goto("http://127.0.0.1:5191/admin/students?filter=archived");
  const archived = page.getByTestId("student").filter({ hasText: gone });
  await expect(archived).toContainText("Arxivda: kelmay qoʻygan");
  await expect(archived).toContainText("82 kun qarzdor");
  await archived.getByRole("link").click();
  const note = page.getByTestId("archived-note");
  await expect(note).toContainText("Arxivda: kelmay qoʻygan");
  await expect(page.getByTestId("overview-tiles")).toContainText("82 kun qarzdor");
  await page.screenshot({ path: "e2e/.results/admin-archived-card.png" });
  await note.getByRole("button", { name: "Tiklash va guruhiga qaytarish" }).click();
  await expect(note).toHaveCount(0);
  await expect(page.getByTestId("student")).toContainText(`${E2E_PREFIX}Uzoq ${stamp}`);

  // Kartadan arxivlash
  await page.getByRole("tab", { name: "Oila" }).click();
  await page.getByRole("button", { name: /^Arxivlash/ }).click();
  await sheet.getByRole("button", { name: "Arxivlash", exact: true }).click();
  await expect(note).toBeVisible();
});
