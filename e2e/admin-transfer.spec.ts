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
    page.getByRole("button", { name: "Yuklab olish", exact: true }).click(),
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

test("T-418: rasmlar alohida fayllarda: bot yubora olmasa qurilmaga yuklanadi, tor ekranda ham sigʻadi (BR-E02)", async ({
  page,
  request,
}) => {
  const at = "2027-01-02T04:00:00.000Z";
  const plan = { at, count: 165, missing: 0, bytes: 34 * 1024 * 1024, parts: 2 };
  const asked: string[] = [];
  await page.route("**/api/admin/transfer/photos", (r) => r.fulfill({ json: plan }));
  await page.route("**/api/admin/transfer/photos/*", async (r) => {
    const { to } = r.request().postDataJSON() as { to: string };
    asked.push(`${new URL(r.request().url()).pathname.split("/").at(-1)}:${to}`);
    if (to === "chat" && asked.length > 2)
      return r.fulfill({ status: 409, json: { code: "BOT_BLOCKED", message: "Bot yubora olmadi" } });
    return to === "chat"
      ? r.fulfill({ status: 204 })
      : r.fulfill({ body: "PK", contentType: "application/zip" });
  });
  await loginAdmin(page, request, "settings?bolim=malumot");
  const box = page.getByTestId("transfer-photos");
  await expect(box).toContainText("165 ta, 34 MB");
  await expect(box).toContainText("2 ta fayl boʻlib keladi");
  for (const width of [320, 360, 430]) {
    await page.setViewportSize({ width, height: 780 });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over).toBeLessThanOrEqual(0);
  }
  const button = box.getByRole("button", { name: "Rasmlarni yuklab olish" });
  await button.click();
  await expect(page.getByTestId("notice")).toContainText("Rasmlar Telegram'ingizga yuborildi");
  expect(asked).toEqual(["1:chat", "2:chat"]);
  const [dl] = await Promise.all([page.waitForEvent("download"), button.click()]);
  expect(dl.suggestedFilename()).toMatch(/^rasmlar-\d{4}-\d{2}-\d{2}-1\.zip$/);
  await expect(page.getByTestId("notice")).toContainText("shu qurilmaga yuklandi");
  expect(asked.slice(2)).toEqual(["1:chat", "1:file", "2:chat", "2:file"]);
});
