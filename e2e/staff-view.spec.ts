import { PrismaClient } from "@samarqand/db";
import { expect, test, type Page } from "@playwright/test";
import { E2E_OWNER } from "../playwright.config";
import { createStudent, loginAdmin } from "./api";
import { newTgId, openAsTelegram } from "./telegram";

const MINIAPP = /127\.0\.0\.1:5190\//;
const ADMIN = /127\.0\.0\.1:5191\/admin\/?$/;

async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Menyu", exact: true }).click();
  return page.getByRole("dialog", { name: "Menyu" });
}

test("BR-A07, T-351: ustoz Telegramʼda oʻquvchi va ota-ona koʻrinishiga oʻtadi, admin panelga qaytadi", async ({
  page,
}) => {
  await openAsTelegram(page, { id: newTgId(), first_name: "Ustoz", username: E2E_OWNER });
  await expect(page).toHaveURL(ADMIN);
  const menu = await openMenu(page);
  // T-371: yopiq turganda menyuda joy egallamaydi; pastdagi ism qatorida ochiladi
  await expect(menu.getByRole("button", { name: "Ota-ona sifatida" })).toHaveCount(0);
  await menu.getByRole("button", { name: /^Hisob:/ }).click();
  await expect(menu.getByRole("button", { name: "Ota-ona sifatida" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/staff-view-menu.png" });
  await menu.getByRole("button", { name: "Oʻquvchi sifatida" }).click();

  await expect(page).toHaveURL(MINIAPP);
  const bar = page.getByTestId("staff-view");
  await expect(bar).toContainText("Oʻquvchi");
  const nav = page.getByRole("navigation", { name: "Pastki menyu" });
  await expect(nav.getByRole("link", { name: "Darslar" })).toBeVisible();
  // Token manzil satrida qolmaydi
  expect(page.url()).not.toContain("view=");
  await page.screenshot({ path: "e2e/.results/staff-view-student.png" });
  // Yangilansa ham shu ko'rinishda qoladi
  await page.reload();
  await expect(nav.getByRole("link", { name: "Darslar" })).toBeVisible();

  await bar.getByRole("button", { name: "Ota-ona" }).click();
  await expect(nav.getByRole("link")).toHaveText(["Asosiy", "Ustozga yozish", "Profil"]);
  // T-372: xodimning farzandi yo'q: bo'sh kabinet emas, o'quvchi tanlash taklif qilinadi
  await expect(page.getByText("Oʻquvchi tanlanmagan")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/staff-view-parent.png" });

  await page.getByRole("button", { name: "Oʻquvchilar roʻyxati" }).click();
  await expect(page).toHaveURL(/5191\/admin\/students/);
  await expect(page.getByRole("heading", { level: 1, name: "Oʻquvchilar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Menyu", exact: true })).toBeVisible();
});

test("BR-A07, T-351: brauzerda oʻquvchi kartasidan uning ota-onasi koʻradigan sahifa, toʻlovsiz", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Korinish Farzand", phone: "998901112351" });
  const prisma = new PrismaClient();
  const u = await prisma.user.findUniqueOrThrow({ where: { telegramId: BigInt(s.tg) } });
  await prisma.$disconnect();
  // Telegram'siz: oddiy brauzerdagi admin panel
  await page.route("https://telegram.org/js/telegram-web-app.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: "" }),
  );
  await loginAdmin(page, request, `students/${u.id}?tab=parents`);
  await page.getByRole("button", { name: "Ota-ona koʻradigan sahifani ochish" }).click();
  await expect(page).toHaveURL(MINIAPP);
  const child = page.getByTestId("child");
  await expect(child).toContainText("Korinish Farzand");
  await expect(child.getByTestId("child-access")).toBeVisible();
  await expect(page.getByRole("link", { name: "Obunani toʻlash" })).toHaveCount(0);
  await page.reload();
  await expect(child).toContainText("Korinish Farzand");
  await page.screenshot({ path: "e2e/.results/staff-view-child.png" });
});

test("BR-A07: oʻquvchida almashtirish paneli yoʻq, soxta koʻrinish tokeni hech narsa bermaydi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Oddiy Oquvchi", phone: "998901112352" });
  const fake = `x.${Buffer.from(JSON.stringify({ view: "PARENT" })).toString("base64url")}.x`;
  await openAsTelegram(page, { id: s.tg, first_name: "Oddiy" }, `/#view=${fake}`);
  await expect(page.getByTestId("hero")).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Pastki menyu" }).getByRole("link", { name: "Darslar" }),
  ).toBeVisible();
  await expect(page.getByTestId("staff-view")).toHaveCount(0);
});
