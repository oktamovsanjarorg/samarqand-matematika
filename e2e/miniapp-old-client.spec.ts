import { expect, test } from "@playwright/test";
import { newTgId, openAsTelegram } from "./telegram";

test("BR-S02: eski Telegram'da raqam tugmasi o'rniga yo'l-yo'riq chiqadi", async ({ page }) => {
  await openAsTelegram(page, { id: newTgId(), first_name: "Bola" }, "/", { oldClient: true });
  await expect(page.getByText("Telegram ilovangizni yangilang")).toBeVisible();
  await expect(page.getByRole("button", { name: "Raqamni ulashish" })).toHaveCount(0);
});
