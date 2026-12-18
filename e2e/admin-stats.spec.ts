import { expect, test } from "@playwright/test";
import { PrismaClient } from "@samarqand/db";
import { adminNav, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-162, T-300: statistika boʻlimlarga ajratilgan; oy almashadi; 8 haftalik faollik", async ({
  page,
  request,
}) => {
  // Bo'sh bazada "Hali oʻquvchi yoʻq" chiqadi: spec boshqa testlar qoldirgan o'quvchiga tayanmasin
  await createStudent(request, { fullName: "Stat Oquvchi" });
  await loginAdmin(page, request);
  await adminNav(page, "Statistika");
  await expect(page).toHaveURL(/\/admin\/stats$/);
  await expect(page.getByRole("heading", { name: "Statistika" })).toBeVisible();
  // Ustozda birinchi bo'lim: To'lovlar
  await expect(page.getByRole("tab", { name: "Toʻlov" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("income-hero")).toContainText("Tushum");
  await page.getByRole("tab", { name: "Oʻqish" }).click();
  await expect(page).toHaveURL(/bolim=oqish/);
  await expect(page.getByText("Mavzu testlarida toʻgʻri")).toBeVisible();
  await expect(page.getByTestId("week-bar")).toHaveCount(8);
  await page.getByRole("tab", { name: "Davomat" }).click();
  await expect(page.getByRole("heading", { name: "Davomat guruhlar boʻyicha" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-stats.png", fullPage: true });

  // Bo'sh o'tgan oy: davomat yo'q yozuvi, so'rov shu oy bilan ketadi
  const req = page.waitForRequest((r) => r.url().includes("/admin/stats?month=2020-01"));
  await page.getByLabel("Oy", { exact: true }).fill("2020-01");
  await req;
  await expect(page.getByText("Bu oyda davomat olinmagan")).toBeVisible();
});

test("T-211, BR-B05: ustozga to'lov statistikasi; bosh sahifada shu oy tushumi", async ({
  page,
  request,
}) => {
  // Qabul qilingan, lekin to'lamagan o'quvchi: "Hozir to'lamagan" kartasida ro'yxat havolasi chiqadi
  const s = await createStudent(request, { fullName: "Tolamagan Statistika" });
  const prisma = new PrismaClient();
  try {
    // "Hozir" sonlari faqat guruhdagilarni sanaydi: guruhsiz o'quvchi havolani bermaydi
    const g = await prisma.group.create({ data: { name: `${E2E_PREFIX}Tushum ${Date.now()}` } });
    await prisma.user.update({
      where: { telegramId: BigInt(s.tg) },
      data: { student: { update: { acceptedAt: new Date(), accessMode: "AUTO", groupId: g.id } } },
    });
  } finally {
    await prisma.$disconnect();
  }
  await loginAdmin(page, request);
  // R-06: Bugun sahifasida shu oy tushumi va faol to'lovi borlar ulushi
  const tiles = page.getByTestId("income");
  await expect(tiles).toContainText(/tushumi/);
  await expect(tiles).toContainText("Faol toʻlovi bor");
  await expect(page.getByRole("region", { name: "Ishni boshlash" })).toHaveCount(0);
  await tiles.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-dashboard-payments.png", fullPage: true });

  await page.getByTestId("activity").getByRole("link", { name: "Statistika" }).click();
  await expect(page).toHaveURL(/\/admin\/stats$/);
  const section = page.getByRole("region", { name: "Toʻlovlar statistikasi" });
  await expect(section).toContainText("Tushum");
  await expect(section).toContainText("Birinchi marta toʻlagan");
  await expect(section.getByTestId("month-bar")).toHaveCount(6);
  await expect(section.getByTestId("receipts")).toContainText(/chek/);
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-stats-payments.png", fullPage: true });
  await page.setViewportSize({ width: 1366, height: 900 });
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-stats-payments-desktop.png", fullPage: true });

  // Bo'sh o'tgan oy: grafik bo'sh yozuvi, so'rov shu oy bilan ketadi
  const req = page.waitForRequest((r) => r.url().includes("/admin/stats/payments?month=2020-01"));
  await page.getByLabel("Oy", { exact: true }).fill("2020-01");
  await req;
  await expect(section).toContainText("Bu oylarda toʻlov tasdiqlanmagan");
  await expect(section.getByTestId("receipts")).toHaveText("Bu oyda chek yuborilmagan");

  // Grafik ustunlari va o'tgan oyga nisbatan foiz: oylar summasi shu yerda beriladi, qolgani serverdan
  const months = [7, 8, 9, 10, 11, 12].map((m, i) => ({
    month: `2019-${String(m).padStart(2, "0")}`,
    sumUzs: (i + 1) * 450_000,
    count: i + 3,
  }));
  await page.route("**/api/admin/stats/payments?month=2019-12", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...((await res.json()) as object), months } });
  });
  await page.getByLabel("Oy", { exact: true }).fill("2019-12");
  const bars = section.getByTestId("month-bar");
  await expect(bars.last()).toHaveAttribute("aria-label", "Dek: 2 700 000 soʻm, 8 ta toʻlov");
  await expect(section).toContainText("oʻtgan oyga nisbatan +20%");
  await expect(bars.last()).toContainText("2,7 mln");
  await section.screenshot({ path: "e2e/.results/admin-stats-income-chart.png" });

  await section.getByRole("link", { name: "Toʻlamagan", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/students\?filter=unpaid$/);
});

test("T-290: to'lov statistikasida guruhlar bo'yicha qarzdorlar; son bosilsa shu guruhning to'lamaganlari", async ({
  page,
  request,
}) => {
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const s = await createStudent(request, { fullName: `Qarzdor ${stamp}ov` });
  const prisma = new PrismaClient();
  const g = await prisma.group.create({ data: { name: `${E2E_PREFIX}Qarz ${stamp}` } });
  try {
    await prisma.user.update({
      where: { telegramId: BigInt(s.tg) },
      data: { student: { update: { acceptedAt: new Date(), accessMode: "AUTO", groupId: g.id } } },
    });
  } finally {
    await prisma.$disconnect();
  }
  await loginAdmin(page, request, "stats");
  const row = page.getByTestId("payment-group").filter({ hasText: g.name });
  await expect(row).toContainText("0/1");
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-stats-groups.png" });
  await row.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/students\\?filter=unpaid&group=${g.id}`));
  await expect(page.getByTestId("student").filter({ hasText: `Qarzdor ${stamp}ov` })).toHaveCount(1);
});
