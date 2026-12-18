import { expect, test } from "@playwright/test";
import { PrismaClient } from "@samarqand/db";
import { createStudent, loginAdmin } from "./api";
import { violations } from "./axe";
import { E2E_PREFIX } from "./telegram";

test("T-361, BR-B10: qarzdorga va'da va sabab yoziladi, muddati o'tgan va'da ko'rinadi, guruhga eslatma", async ({
  page,
  request,
}) => {
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const [a, b] = [`Qarzdor Anvar${stamp}`, `Qarzdor Botir${stamp}`];
  const [sa, sb] = [
    await createStudent(request, { fullName: a, phone: "998901112271" }),
    await createStudent(request, { fullName: b, phone: "998901112272" }),
  ];
  const group = `${E2E_PREFIX}Qarz ${stamp}`;
  const prisma = new PrismaClient();
  try {
    const g = await prisma.group.create({ data: { name: group, priceUzs: 300_000 } });
    for (const s of [sa, sb])
      await prisma.user.update({
        where: { telegramId: BigInt(s.tg) },
        data: { student: { update: { groupId: g.id, acceptedAt: new Date() } } },
      });
    // Va'da kuni o'tib ketgan
    await prisma.user.update({
      where: { telegramId: BigInt(sb.tg) },
      data: { followUps: { create: { kind: "PROMISE", promisedAt: new Date("2026-01-05") } } },
    });
  } finally {
    await prisma.$disconnect();
  }

  await loginAdmin(page, request, "payments?filter=unpaid");
  await page.getByLabel("Oʻquvchini qidirish").fill(stamp);
  const rows = page.getByTestId("pay-student");
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: b })).toContainText("Vaʼda muddati oʻtdi: 05.01");

  // T-364: guruh narxi bo'yicha kutilayotgan tushum ko'rinadi
  const forecast = page.getByTestId("forecast");
  await expect(forecast).toContainText("Hamma toʻlasa, oy oxirida");
  await forecast.screenshot({ path: "e2e/.results/admin-forecast.png" });

  const row = rows.filter({ hasText: a });
  await row.getByRole("button", { name: `${a}: belgilash` }).click();
  const sheet = page.getByTestId("debtor");
  await expect(sheet.getByRole("link", { name: "Oʻquvchiga qoʻngʻiroq" })).toBeVisible();
  await sheet.getByRole("button", { name: "Vaʼda berdi" }).click();
  await expect(sheet.getByRole("button", { name: "Saqlash" })).toBeDisabled();
  await sheet.getByLabel("Qaysi kuni toʻlaydi").fill("2030-12-20");
  await sheet.getByLabel("Izoh").fill("oylik olgach");
  await page.screenshot({ path: "e2e/.results/admin-debtors-form.png", fullPage: true });
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(row).toContainText("20.12 gacha vaʼda berdi");
  await expect(row).toContainText("oylik olgach");
  expect(await violations(page, "/payments?filter=unpaid")).toEqual([]);

  // Eslatma tasdiqdan keyin ketadi; e2e'da bot yo'q, natija baribir aytiladi
  await page.getByRole("button", { name: "2 kishiga botdan eslatish" }).click();
  await expect(page.getByTestId("remind-ask")).toContainText("2 ta oʻquvchiga va ularning ota-onasiga");
  await page.screenshot({ path: "e2e/.results/admin-debtors.png", fullPage: true });
  await page.getByRole("button", { name: "2 kishiga yuborish" }).click();
  await expect(page.getByTestId("remind").getByRole("status")).toContainText("eslatma yetdi");
  await page.setViewportSize({ width: 1366, height: 860 });
  await page.screenshot({ path: "e2e/.results/admin-debtors-desktop.png", fullPage: true });
});
