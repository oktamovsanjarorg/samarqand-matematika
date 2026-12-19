import { expect, test } from "@playwright/test";
import { createStudent, sharePhone } from "./api";
import { violations } from "./axe";
import { newTgId, openAsTelegram, setHasPractice } from "./telegram";

test("T-166: Telegram'siz ochilsa landing: bot tugmasi, kontent soni, xodim havolasisiz; WCAG AA", async ({
  page,
}) => {
  await page.route("**/assets/telegram-web-app-*.js", (r) => r.fulfill({ body: "" }));
  await page.goto("http://127.0.0.1:5190/");
  // Haqiqiy API: test muhitida bot yo'q, tugma ko'rinmaydi, sahifa baribir ochiladi
  await expect(page.getByRole("heading", { level: 1, name: "Samarqand matematika" })).toBeVisible();
  // T-174: landing o'quvchi va ota-ona uchun, xodim paneliga havola yo'q
  await expect(page.locator('a[href*="admin"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Telegramʼda ochish" })).toHaveCount(0);

  await page.route("**/api/public/landing", (r) =>
    r.fulfill({
      json: { botLink: "https://t.me/sinov_bot", content: { topics: 4, lessons: 12, questions: 230 } },
    }),
  );
  await page.reload();
  await expect(page.getByRole("link", { name: "Telegramʼda ochish" })).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Telegramʼda ochish" }).first()).toHaveAttribute(
    "href",
    "https://t.me/sinov_bot",
  );
  await expect(page.getByLabel("Platformada")).toContainText("230test savoli");
  expect(await violations(page, "landing")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/landing.png", fullPage: true });
});

test("T-393: telegram-web-app.js o'z serverimizdan, telegram.org'ga so'rov yo'q (Mini App va panel)", async ({
  page,
}) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).hostname.endsWith("telegram.org")) external.push(r.url());
  });
  for (const url of ["http://127.0.0.1:5190/", "http://127.0.0.1:5191/admin/"]) {
    const script = page.waitForResponse((r) => /\/assets\/telegram-web-app-[0-9a-f]+\.js$/.test(r.url()));
    await page.goto(url);
    const res = await script;
    expect(res.status(), res.url()).toBe(200);
    await expect.poll(() => page.evaluate(() => typeof window.Telegram?.WebApp)).toBe("object");
  }
  expect(external).toEqual([]);
});

test.describe("Mini App", () => {
  test("BR-S01, BR-S02, BR-S04: yangi o'quvchi onboarding'dan o'tadi (T-224: avval raqam)", async ({
    page,
    request,
  }) => {
    const id = newTgId();
    await openAsTelegram(page, { id, first_name: "Yangi" });
    await expect(page.getByText("1/2. Telefon raqami")).toBeVisible();
    await page.screenshot({ path: "e2e/.results/miniapp-onboarding.png" });
    await page.getByRole("button", { name: "Raqamni ulashish" }).click();
    await expect(page.getByText("Raqam kutilmoqda…")).toBeVisible();
    await sharePhone(request, id, "998901112200");

    await expect(page.getByText("2/2. Ism va familiya")).toBeVisible({ timeout: 10_000 });
    const name = page.getByPlaceholder("Masalan: Aziz Karimov");
    await name.fill("Aziz");
    await expect(page.getByText(/Ism va familiyani/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Boshlash" })).toBeDisabled();
    await name.fill("Aziz Karimov");
    await page.getByRole("button", { name: "Boshlash" }).click();
    // t1218 (BR-S13): ro'yxatdan o'tgan, lekin guruhsiz: yagona ekran "guruhga qo'shilmagansiz"
    await expect(page.getByTestId("not-member")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("navigation")).toHaveCount(0);
  });

  test("T-189: onboarding'dan o'tgan o'quvchi uchta tab orasida yuradi", async ({ page, request }) => {
    const s = await createStudent(request, { fullName: "Brauzer Testov", phone: "998901112201" });
    // T-189: profil kirish javobida keladi, ochilishda alohida /me/profile so'rovi yo'q
    const profileCalls: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/me/profile")) profileCalls.push(r.url());
    });
    await setHasPractice(page, true);
    await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" });
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link")).toHaveText(["Bugun", "Mashq", "Natijalar", "AI yordamchi", "Profil"]);
    expect(profileCalls).toEqual([]);
    // BR-A04: qabul qilinmagan o'quvchi nima yetishmayotganini ko'radi
    const access = page.getByTestId("access");
    await expect(access).toContainText("Ustoz qabul qildi");
    await expect(access.getByLabel("Kutilmoqda")).toHaveCount(2);
    await expect(page.getByTestId("first-step")).toBeVisible();
    await page.screenshot({ path: "e2e/.results/miniapp-home-new.png" });
    await nav.getByRole("link", { name: "Mashq" }).click();
    await expect(page).toHaveURL(/\/practice$/);
    await nav.getByRole("link", { name: "Profil" }).click();
    await expect(page.getByText("Brauzer Testov")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
