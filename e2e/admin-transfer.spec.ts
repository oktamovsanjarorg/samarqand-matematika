import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { createStudent, loginAdmin } from "./api";

test("T-409, T-410: ustoz Sozlamalarda maʼlumotlarini bitta Excel qilib oladi, fayl botga ham ketadi (BR-E01)", async ({
  page,
  request,
}) => {
  await createStudent(request, { fullName: "Koʻchirish Sinovi" });
  await loginAdmin(page, request, "settings");
  await page.getByRole("link", { name: "Maʼlumotlarni yuklab olish" }).click();
  const box = page.getByTestId("transfer-counts");
  await expect(box.getByRole("listitem").filter({ hasText: "Oʻquvchilar" })).toContainText(/[1-9]/);
  // Fayl qayerga borishi ustozga aytilmaydi (BR-E01)
  await expect(page.locator("body")).not.toContainText(/ustoz (platforma|bot)/i);
  await expect(box.getByRole("listitem").filter({ hasText: "Yozishmalar" })).toBeVisible();
  await expect(page.getByText("Parol va kirish kodlari kirmaydi")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-transfer.png", fullPage: true });

  const [dl, sent] = await Promise.all([
    page.waitForEvent("download"),
    page.waitForRequest((r) => r.url().includes("/api/admin/me/file?name=") && r.method() === "POST"),
    page.getByRole("button", { name: "Yuklab olish" }).click(),
  ]);
  expect(dl.suggestedFilename()).toMatch(/^malumotlar-\d{4}-\d{2}-\d{2}\.xlsx$/);
  expect(decodeURIComponent(new URL(sent.url()).searchParams.get("name") ?? "")).toBe(dl.suggestedFilename());
  // Varaqlar mazmuni transfer-book.test.ts da; bu yerda haqiqiy brauzer yasagan fayl butunligi
  const book = await readFile(await dl.path());
  expect(book.subarray(0, 2).toString()).toBe("PK");
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(book.includes(`xl/worksheets/sheet${n}.xml`)).toBe(true);
  // e2e'da bot o'chiq: fayl server tekshiruvidan o'tgan, faqat yuborilmagan
  await expect(page.getByTestId("notice")).toContainText("Bot faylni yubora olmadi");
});
