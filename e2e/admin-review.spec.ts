import { expect, test } from "@playwright/test";
import { createStudent, grantFree, loginAdmin } from "./api";
import { openAsTelegram } from "./telegram";
import { notebookPng, seedWeekly, solveWeekly } from "./weekly-seed";

test("BR-W05, BR-W06, T-102: ustoz navbatda bir xil xatoni ko'radi, ball qo'yadi, o'quvchi izohni oladi", async ({
  page,
  request,
  browser,
}) => {
  const { admin, id, close } = await seedWeekly(request);
  const png = await notebookPng(browser);
  const a = await createStudent(request, { fullName: "Navbat Birinchi", phone: "998901112209" });
  const b = await createStudent(request, { fullName: "Navbat Ikkinchi", phone: "998901112210" });
  for (const n of ["Navbat Birinchi", "Navbat Ikkinchi"]) await grantFree(request, admin, n);
  await solveWeekly(request, a, { testId: id, png });
  await solveWeekly(request, b, { testId: id, png });

  await loginAdmin(page, request, `weekly/${id}/review`);
  await expect(page.getByRole("tab", { name: "Kutyapti 4" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Shubhali 2" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-review-list.png", fullPage: true });
  // Bitta ekranda bitta yechim: shubhalisi birinchi
  await page.getByRole("button", { name: "Tekshirishni boshlash" }).click();
  const card = page.getByTestId("review-item");
  await expect(card).toContainText("Bir xil xato: yana 1 kishi");
  await expect(card).toContainText("Navbat Birinchi");
  await expect(card).toContainText("2-savol");
  await expect(card).toContainText("Avtomatik: 0 ball (yechim rasmi yoʻq)");
  await page.getByLabel("Izoh").fill("Daraja: 2·2·2 = 8, koʻpaytirishni tekshir");
  await page.getByRole("button", { name: "0 ball" }).click();
  await page.getByRole("button", { name: "Roʻyxatga qaytish" }).click();
  await expect(page.getByRole("tab", { name: "Kutyapti 3" })).toBeVisible();

  // T-102: bitta savolni hamma o'quvchida ketma-ket tekshirish
  await page
    .getByRole("group", { name: "Savol" })
    .getByRole("button", { name: /^1-savol/ })
    .click();
  await expect(page.getByTestId("review-row")).toHaveCount(2);
  await page.getByTestId("review-row").first().click();
  await expect(card).toContainText("1-savol");
  await expect(card.getByRole("img", { name: "Yechim rasmi 1" })).toBeVisible();
  // T-356: rasm to'liq ekranda, Escape yopadi
  await card.getByRole("button", { name: "Yechim rasmi 1: kattalashtirish" }).click();
  const viewer = page.getByRole("dialog", { name: "Yechim rasmi 1" });
  await viewer.getByRole("button", { name: "Kattalashtirish" }).click();
  await expect(viewer.getByTestId("zoom-percent")).toHaveText("150%");
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-review.png", fullPage: true });
  await page.getByRole("button", { name: "1 ball" }).click();
  // Ikkinchi o'quvchining shu savoli ochiladi
  await expect(card).toContainText("1-savol");
  await page.getByRole("button", { name: "Roʻyxatga qaytish" }).click();
  await page.getByRole("tab", { name: "Hammasi 2" }).click();
  await expect(page.getByTestId("review-row").filter({ hasText: "1 ball" })).toHaveCount(1);
  await page.getByRole("group", { name: "Savol" }).getByRole("button", { name: "Hamma savol" }).click();
  await expect(page.getByTestId("review-row")).toHaveCount(4);
  await expect(page.getByTestId("review-row").filter({ hasText: "0 ball" })).toHaveCount(1);
  await page.screenshot({ path: "e2e/.results/admin-review-all.png", fullPage: true });

  expect((await close()).ok()).toBe(true);
  await openAsTelegram(page, { id: a.tg, first_name: "Oquvchi" }, `/weekly/${id}`);
  await expect(page.getByTestId("score")).toContainText("1/2");
  await expect(page.getByTestId("feedback")).toContainText("Ustoz izohi: Daraja: 2·2·2 = 8");
  await page.screenshot({ path: "e2e/.results/miniapp-weekly-feedback.png", fullPage: true });
});
