import { expect, test } from "@playwright/test";
import { PrismaClient } from "@samarqand/db";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-061, T-105, R-06: Bugun sahifasida kutayotgan ishlar, bosilsa bo'limga o'tadi", async ({
  page,
  request,
}) => {
  // Yangi (qabul qilinmagan) o'quvchi: "N ta yangi o'quvchi" qatori chiqadi
  await createStudent(request, { groupless: true, fullName: "Yangi Kelgan" });
  await loginAdmin(page, request);
  await expect(page.getByRole("heading", { name: "Bugun", exact: true })).toBeVisible();
  const card = page.getByTestId("todo").filter({ hasText: /\d+ ta yangi oʻquvchi/ });
  await expect(card).toBeVisible();
  // T-105, R-06: faollik va ota-onalar ulanishi; hech qachon to'lmaydigan kartalar (haftalik, mavzu testi) yo'q
  const activity = page.getByTestId("activity");
  await expect(activity).toContainText("Bugun ilovaga kirgan");
  await expect(activity).toContainText("Ota-onasi ulangan");
  await expect(page.getByText("Yopilgan haftalik test hali yoʻq")).toHaveCount(0);
  await expect(page.getByText(/mavzu testi qayta ishlanmagan/)).toHaveCount(0);
  // T-211: shu oy tushumi faqat ustozga
  await expect(page.getByTestId("income")).toContainText("soʻm");
  await page.screenshot({ path: "e2e/.results/admin-dashboard.png", fullPage: true });

  // T-357: ish yashiriladi, sahifa yangilansa ham qaytmaydi; "Yashirilganlarni ko'rsatish" qaytaradi
  await page.getByRole("button", { name: "Yashirish: Yangi oʻquvchilar" }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  const restore = page.getByTestId("todos").getByRole("button", { name: /^Yashirilganlarni/ });
  await expect(restore).toHaveText("Yashirilganlarni koʻrsatish (1)");
  await expect(card).toHaveCount(0);
  await restore.click();
  await expect(card).toBeVisible();

  await page.setViewportSize({ width: 1366, height: 860 });
  await page.screenshot({ path: "e2e/.results/admin-dashboard-desktop.png" });
  await card.click();
  await expect(page).toHaveURL(/\/admin\/students\/review$/);
});

test("R-06: kompyuterda ikki ustun va sarlavhadagi tezkor amallar; telefonda qidiruv va xabarlar belgisi", async ({
  page,
  request,
}) => {
  await loginAdmin(page, request);
  const search = page.getByRole("link", { name: "Oʻquvchini qidirish" });
  await expect(search).toBeVisible();
  await expect(page.getByRole("link", { name: "Xabarlar", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Toʻlov kiritish" })).toBeHidden();
  await page.setViewportSize({ width: 1366, height: 860 });
  await expect(search).toBeHidden();
  await page.getByRole("link", { name: "Oʻquvchi qoʻshish" }).click();
  await expect(page.getByTestId("manual-add")).toBeVisible();
  await page.goBack();
  const todos = await page.getByTestId("todos").boundingBox();
  const activity = await page.getByTestId("activity").boundingBox();
  // Faollik o'ng ustunda
  expect(activity?.x ?? 0).toBeGreaterThan((todos?.x ?? 0) + (todos?.width ?? 0));
  await page.screenshot({ path: "e2e/.results/admin-today-desktop.png" });
});

test("T-063, BR-R02: bosh sahifada e'tibor kerak o'quvchi sababi bilan", async ({ page, request }) => {
  const s = await createStudent(request, { fullName: "Uzoq Yoqolgan", phone: "998901112281" });
  const prisma = new PrismaClient();
  try {
    await prisma.user.update({
      where: { telegramId: BigInt(s.tg) },
      data: {
        lastSeenAt: new Date(Date.now() - 9 * 24 * 3600_000),
        // BR-S13: "e'tibor kerak" faqat faol guruhdagi o'quvchilar
        student: {
          update: { acceptedAt: new Date(), group: { create: { name: `${E2E_PREFIX}Eʼtibor ${s.tg}` } } },
        },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
  await loginAdmin(page, request);
  // Boshqa testlar o'quvchilari ham ro'yxatda bo'lishi mumkin: ro'yxat qisqa bo'lsa to'liq ochiladi
  const more = page.getByTestId("attention").getByRole("button", { name: /^Hammasi \d+$/ });
  await expect(page.getByTestId("attention")).toBeVisible();
  if (await more.isVisible()) await more.click();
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
  await expect(page.getByTestId("overview-tiles")).toContainText("Toʻlov");
  await page.getByRole("tab", { name: "Davomat" }).click();
  await expect(page.getByTestId("card-school")).toContainText(`${E2E_PREFIX}Eʼtibor ${s.tg}`);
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
  await expect(page.getByTestId("activity")).toBeVisible();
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

test("T-274, R-06: Bugun sahifasida sana; hozirgi dars to'q ko'k blokda, bir bosishda davomat", async ({
  page,
  request,
}) => {
  // Bugungi dars: hech bo'lmasa bitta guruh, vaqti o'tgan, davomati olinmagan (shu test yaratadi)
  const t = Math.random().toString(36).slice(2, 7).replace(/\d/g, "x");
  const s = await createStudent(request, { fullName: `Hozirgi ${t}ov` });
  const prisma = new PrismaClient();
  const g = await prisma.group.create({
    data: { name: `${E2E_PREFIX}Hozir ${t}`, schedule: "Har kuni 00:00" },
  });
  try {
    await prisma.user.update({
      where: { telegramId: BigInt(s.tg) },
      data: { student: { update: { groupId: g.id } } },
    });
  } finally {
    await prisma.$disconnect();
  }
  await loginAdmin(page, request);
  await expect(page.getByTestId("today-date")).toHaveText(/^[A-Z][a-z]+, \d{1,2}-[a-z]+$/);
  const hero = page.getByTestId("today-hero");
  await expect(hero).toContainText(/Hozir dars|Keyingi dars/);
  await page.screenshot({ path: "e2e/.results/admin-today-home.png" });
  await hero.getByRole("link", { name: "Davomat olish" }).click();
  await expect(page).toHaveURL(/\/attendance\?group=/);
  await expect(page.getByRole("heading", { level: 1, name: "Davomat" })).toBeVisible();
});
