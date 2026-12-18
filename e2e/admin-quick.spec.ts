import { expect, test } from "@playwright/test";
import { adminHeaders, adminNav, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("T-335, T-336, BR-QT06: ustoz test yaratadi, kalitni yozadi, PDF yuklaydi va nashr qiladi", async ({
  page,
  request,
}) => {
  const title = `${E2E_PREFIX}Kasrlar sinovi ${Date.now()}`;
  await loginAdmin(page, request);
  await adminNav(page, "Testlar");
  await page.getByRole("link", { name: "Yangi test" }).click();
  await page.getByRole("link", { name: "Ilovada, faylim bor" }).click();

  // Ekranda ikki maydon: nom va savollar soni (− / +)
  await page.getByLabel("Test nomi").fill(title);
  await page.getByLabel("Savollar soni").fill("5");
  await page.getByRole("button", { name: "Bitta koʻp" }).click();
  await page.getByRole("button", { name: "Bitta kam" }).click();
  // Qo'shimcha: oxirgi 1 savol son javob
  await page.getByRole("button", { name: "Qoʻshimcha sozlamalar" }).click();
  await page.getByLabel("Nechta savol").fill("1");
  await page.getByLabel("Yangi boʻlim turi").selectOption("numeric");
  await page.getByRole("button", { name: "Ajratish" }).click();
  await expect(page.getByTestId("quick-section")).toHaveCount(2);
  await page.screenshot({ path: "e2e/.results/admin-quick-new.png", fullPage: true });
  await page.getByRole("button", { name: "Davom etish: kalit va fayl" }).click();

  // Kalit: matn bilan, kirillcha ham; xato aniq aytiladi
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  const text = page.getByLabel("1–4 kalit matni");
  await text.fill("a b");
  await expect(page.getByRole("alert").first()).toHaveText("3, 4-savol javobi yoʻq");
  await text.fill("1-a 2-б 3-c 4-d");
  await expect(page.getByRole("alert")).toHaveCount(0);
  const voided = page.getByRole("button", { name: "4-savol: bekor qilish" });
  await voided.click();
  await expect(voided).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("5-savol javobi").fill("3/4");
  await expect(page.getByTestId("key-status")).toHaveText("✓ 5 ta javob tayyor");
  await page.getByRole("button", { name: "Kalitni saqlash" }).click();
  await expect(page.getByText("Saqlandi")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-quick-key.png", fullPage: true });

  // Nashr: fayl yo'q — tugma yopiq
  const publish = page.getByRole("button", { name: "Nashr qilish va oʻquvchilarga yuborish" });
  await expect(publish).toBeDisabled();
  await page.getByRole("tab", { name: "Fayl" }).click();
  await page.getByLabel("Test fayli").setInputFiles("e2e/fixtures/quick-test.pdf");
  await expect(page.getByTestId("quick-page")).toHaveCount(2, { timeout: 20_000 });
  await page.getByLabel("Test fayli").setInputFiles("e2e/fixtures/quick-page1.png");
  await expect(page.getByTestId("quick-page")).toHaveCount(3, { timeout: 20_000 });
  await page.getByRole("button", { name: "3-sahifani oʻchirish" }).click();
  await expect(page.getByTestId("quick-page")).toHaveCount(2);
  await expect(page.getByRole("img", { name: "1-sahifa" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-quick-file.png", fullPage: true });

  await publish.click();
  await expect(page.getByText(/Nashr qilingan · \d+ ta oʻquvchiga xabar ketdi/)).toBeVisible();

  // Kalit serverda: 4-savol bekor qilingan, 5-savol son
  const id = page.url().split("/").pop() ?? "";
  const res = await request.get(`${API}/admin/quick-tests/${id}`, { headers: await adminHeaders(request) });
  const t = (await res.json()) as { key: unknown[] };
  expect(t.key).toEqual([
    { t: "choice", v: ["a"] },
    { t: "choice", v: ["b"] },
    { t: "choice", v: ["c"] },
    { t: "void" },
    { t: "numeric", v: "3/4" },
  ]);
  await adminNav(page, "Testlar");
  await expect(page.getByTestId("quick-row").filter({ hasText: title })).toContainText("Ochiq");
});
