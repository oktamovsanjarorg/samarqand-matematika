import { writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createStudent, grantFree } from "./api";
import { openAsTelegram } from "./telegram";
import { notebookPng, seedWeekly, solveWeekly } from "./weekly-seed";

test("T-194: haftalik natija kartasi JPEG bo'lib botga ketadi; bot yeta olmasa sabab ko'rinadi", async ({
  page,
  request,
  browser,
}) => {
  const w = await seedWeekly(request);
  const s = await createStudent(request, { fullName: "Karta Ulashuvchi", phone: "998901112294" });
  await grantFree(request, w.admin, "Karta Ulashuvchi");
  await solveWeekly(request, s, { testId: w.id, png: await notebookPng(browser), full: true });
  expect((await w.close()).ok()).toBe(true);
  await openAsTelegram(page, { id: s.tg, first_name: "Karta" }, `/weekly/${w.id}`);
  await expect(page.getByTestId("ranking")).toContainText("oʻrningiz: 1/1");

  // E2E'da bot o'chiq: server bot yeta olmadi deydi va o'quvchi sababni ko'radi
  const button = page.getByRole("button", { name: "Natijani ulashish" });
  await button.click();
  await expect(page.getByRole("alert")).toContainText("Botga /start yuboring");

  let jpeg: Buffer | null = null;
  await page.route("**/api/me/share-card", async (route) => {
    jpeg = route.request().postDataBuffer();
    expect(route.request().headers()["content-type"]).toBe("image/jpeg");
    await route.fulfill({ status: 204 });
  });
  await button.click();
  await expect(page.getByRole("status")).toContainText("Rasm botga yuborildi");
  const img = jpeg as Buffer | null;
  expect(img?.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
  expect(img?.length).toBeLessThan(600_000);
  if (img) writeFileSync("e2e/.results/share-card.jpg", img);
  await page.screenshot({ path: "e2e/.results/miniapp-share-button.png" });
});
