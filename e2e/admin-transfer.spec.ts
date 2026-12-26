import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { transferFile } from "@samarqand/shared";
import { createStudent, loginAdmin } from "./api";

test("T-408: ustoz Sozlamalarda maʼlumotlarini yuklab oladi, fayl botga ham ketadi (BR-E01)", async ({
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
  await page.screenshot({ path: "e2e/.results/admin-transfer.png", fullPage: true });

  const [dl, sent] = await Promise.all([
    page.waitForEvent("download"),
    page.waitForRequest((r) => r.url().includes("/api/admin/me/file?name=") && r.method() === "POST"),
    page.getByRole("button", { name: "Yuklab olish" }).click(),
  ]);
  expect(dl.suggestedFilename()).toMatch(/^malumotlar-\d{4}-\d{2}-\d{2}\.json$/);
  expect(decodeURIComponent(new URL(sent.url()).searchParams.get("name") ?? "")).toBe(dl.suggestedFilename());
  const file = transferFile.parse(JSON.parse(await readFile(await dl.path(), "utf8")));
  expect(file.students.some((s) => s.fullName === "Koʻchirish Sinovi")).toBe(true);
  // e2e'da bot o'chiq: fayl server tekshiruvidan o'tgan, faqat yuborilmagan
  await expect(page.getByTestId("notice")).toContainText("Bot faylni yubora olmadi");
});
