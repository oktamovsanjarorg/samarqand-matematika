import { expect, test } from "@playwright/test";
import { PrismaClient } from "@samarqand/db";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-061, T-105: bosh sahifada kutayotgan ishlar, bosilsa bo'limga o'tadi", async ({ page, request }) => {
  // Yangi (qabul qilinmagan) o'quvchi: "Yangi o'quvchilar" kartasi chiqadi
  await createStudent(request, { fullName: "Yangi Kelgan" });
  await loginAdmin(page, request);
  await expect(page.getByRole("heading", { name: "Bugun", exact: true })).toBeVisible();
  const card = page.getByTestId("todo").filter({ hasText: "Yangi oʻquvchilar" });
  await expect(card).toBeVisible();
  await expect(page.getByLabel("Holat")).toContainText("Oʻquvchilar");
  // T-105: muvaffaqiyat o'lchovlari
  await expect(page.getByLabel("Holat")).toContainText("Ota-onasi ulangan oʻquvchilar");
  // T-133: qayta ishlashda o'sish (bo'sh bazada "qayta ishlanmagan")
  await expect(page.getByLabel("Holat")).toContainText(
    /Mavzu testini qayta ishlaganda natija oshgan|qayta ishlanmagan/,
  );
  await expect(page.getByLabel("Holat")).toContainText(
    /topshirgan \(toʻliq kirishlilardan\)|Yopilgan haftalik test hali yoʻq/,
  );
  await page.screenshot({ path: "e2e/.results/admin-dashboard.png", fullPage: true });

  // T-357: ish yashiriladi, sahifa yangilansa ham qaytmaydi; "Yashirilganlarni ko'rsatish" qaytaradi
  await page.getByRole("button", { name: "Yashirish: Yangi oʻquvchilar" }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  const restore = page.getByLabel("Kutayotgan ishlar").getByRole("button", { name: /^Yashirilganlarni/ });
  await expect(restore).toHaveText("Yashirilganlarni koʻrsatish (1)");
  await expect(card).toHaveCount(0);
  await restore.click();
  await expect(card).toBeVisible();

  await page.setViewportSize({ width: 1366, height: 860 });
  await page.screenshot({ path: "e2e/.results/admin-dashboard-desktop.png" });
  await card.click();
  await expect(page).toHaveURL(/\/admin\/students\?filter=new$/);
});

test("T-063, BR-R02: bosh sahifada e'tibor kerak o'quvchi sababi bilan", async ({ page, request }) => {
  const s = await createStudent(request, { fullName: "Uzoq Yoqolgan", phone: "998901112281" });
  const prisma = new PrismaClient();
  try {
    await prisma.user.update({
      where: { telegramId: BigInt(s.tg) },
      data: {
        lastSeenAt: new Date(Date.now() - 9 * 24 * 3600_000),
        student: { update: { acceptedAt: new Date() } },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
  await loginAdmin(page, request);
  const row = page.getByTestId("attention-row").filter({ hasText: "Uzoq Yoqolgan" });
  await expect(row).toContainText("9 kundan beri ilovaga kirmagan");
  await expect(row.getByRole("link", { name: "+998901112281" })).toBeVisible();
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-attention.png", fullPage: true });
  // T-068: ismni bosganda o'quvchi kartasi
  await row.getByRole("link", { name: "Uzoq Yoqolgan" }).click();
  await expect(page).toHaveURL(/\/students\/[a-z0-9]+$/);
  await expect(page.getByTestId("card-status")).toContainText("9 kundan beri ilovaga kirmagan");
  await expect(page.getByTestId("card-status")).toContainText("Toʻliq kirish yopiq");
  // T-094: obuna holati
  await expect(page.getByTestId("card-status")).toContainText("Toʻlov qilinmagan");
  await expect(page.getByTestId("card-study")).toContainText("0 ta test");
  // T-299: bosiladigan kataklar; davomat o'z tabida
  await expect(page.getByTestId("overview-tiles")).toContainText("Obuna");
  await page
    .getByTestId("overview-tiles")
    .getByRole("button", { name: /Davomat/ })
    .click();
  await expect(page.getByTestId("card-school")).toContainText("Guruhsiz");
  await page.getByRole("tab", { name: "Umumiy" }).click();
  await page.screenshot({ path: "e2e/.results/admin-student-card.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: "e2e/.results/admin-student-card-desktop.png", fullPage: true });
});

test("T-143: bosh sahifada o'quvchilarni taklif qilish havolasi, nusxa va ulashish", async ({
  page,
  request,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  // e2e'da bot Telegram'ga chiqmaydi (bot nomi yo'q): havolani shu yerda beramiz
  await page.route("**/api/admin/dashboard/invite", (route) =>
    route.fulfill({ json: { link: "https://t.me/samarqand_e2e_bot" } }),
  );
  await loginAdmin(page, request);
  const card = page.getByTestId("invite");
  await expect(card.getByTestId("invite-link")).toHaveText("https://t.me/samarqand_e2e_bot");
  await expect(card.getByRole("link", { name: "Telegramʼda ulashish" })).toHaveAttribute(
    "href",
    /^https:\/\/t\.me\/share\/url\?url=https%3A%2F%2Ft\.me%2Fsamarqand_e2e_bot&text=/,
  );
  await card.getByRole("button", { name: "Nusxa olish" }).click();
  await expect(card.getByRole("button", { name: "Nusxa olindi" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://t.me/samarqand_e2e_bot");
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-invite.png" });

  // Bot nomi aniqlanmasa karta ko'rinmaydi
  await page.unroute("**/api/admin/dashboard/invite");
  await page.route("**/api/admin/dashboard/invite", (route) => route.fulfill({ json: { link: null } }));
  await page.reload();
  await expect(page.getByLabel("Holat")).toBeVisible();
  await expect(page.getByTestId("invite")).toHaveCount(0);
});

test("T-145: zaxira 36 soatdan eskirgan bo'lsa bosh sahifada ogohlantirish", async ({ page, request }) => {
  // backup.sh dev'da ishlamaydi: faqat todo.backupStaleSince ni almashtiramiz, qolgani serverdan
  await page.route("**/api/admin/dashboard", async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { todo: object };
    route.fulfill({
      response: res,
      json: { ...body, todo: { ...body.todo, backupStaleSince: "2026-11-20T22:00:00.000Z" } },
    });
  });
  await loginAdmin(page, request);
  const alert = page.getByTestId("backup-stale");
  await expect(alert).toContainText("Zaxira nusxa olinmayapti");
  await expect(alert).toContainText("21.11.2026, 03:00");
  await page.screenshot({ path: "e2e/.results/admin-backup-stale.png" });
});

test("T-161: bosh sahifada maslahat: darsi bor, testi yo'q mavzu; havola savollar sahifasiga olib boradi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const c = await apiPost<{ id: string }>(request, "/admin/courses", admin, {
    title: `${E2E_PREFIX}Maslahat ${Date.now()}`,
  });
  const t = await apiPost<{ id: string }>(request, `/admin/courses/${c.id}/topics`, admin, {
    title: "Testsiz mavzu",
  });
  const l = await apiPost<{ id: string }>(request, `/admin/topics/${t.id}/lessons`, admin, {
    title: "Dars",
    body: "Matn",
  });
  for (const path of [`/admin/lessons/${l.id}`, `/admin/courses/${c.id}`]) {
    const res = await request.patch(`http://127.0.0.1:4300/api${path}`, {
      headers: admin,
      data: { isPublished: true },
    });
    expect(res.status()).toBe(200);
  }
  await loginAdmin(page, request);
  const advice = page.getByTestId("advice").filter({ hasText: "dars bor, lekin test yoʻq" });
  await expect(advice).toBeVisible();
  await expect(advice).toContainText("Muhim");
  await advice.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-advice.png", fullPage: true });
  await advice.getByRole("link", { name: "Savol qoʻshish" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/topics\/[^/]+\/questions$/);
});

test("T-274: bosh sahifada bugungi sana va tezkor amallar; \"O'quvchi qo'shish\" forma ochiq holda keladi", async ({
  page,
  request,
}) => {
  await loginAdmin(page, request);
  await expect(page.getByTestId("today-date")).toHaveText(/^\d{1,2}-[a-z]+, [a-z]+$/);
  const quick = page.getByRole("navigation", { name: "Tezkor amallar" });
  await expect(quick.getByRole("link")).toHaveText([
    "Oʻquvchi qoʻshish",
    "Offline natija",
    "Eʼlon yuborish",
    "Davomat olish",
    "Toʻlovlar",
  ]);
  await page.screenshot({ path: "e2e/.results/admin-today-home.png" });
  await quick.getByRole("link", { name: "Oʻquvchi qoʻshish" }).click();
  await expect(page.getByTestId("manual-add")).toBeVisible();
});
