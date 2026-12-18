import { PrismaClient } from "@samarqand/db";
import { expect, test, type Page } from "@playwright/test";
import { E2E_OWNER } from "../playwright.config";
import { adminShell, createStudent, loginAdmin } from "./api";
import { violations } from "./axe";
import { newTgId, openAsTelegram } from "./telegram";

const MINIAPP = /127\.0\.0\.1:5190\//;
const ADMIN = /127\.0\.0\.1:5191\/admin\/?$/;

/** R-06: ilovani ko'rish va chiqish telefonda "Yana" sahifasida */
async function openMenu(page: Page) {
  await page.getByRole("navigation", { name: "Pastki menyu" }).getByRole("link", { name: "Yana" }).click();
  return page.getByRole("list", { name: "Ilovani koʻrish va chiqish" });
}

test("BR-A07, T-351: ustoz Telegramʼda oʻquvchi va ota-ona koʻrinishiga oʻtadi, admin panelga qaytadi", async ({
  page,
  request,
}) => {
  const name = `Tanlangan ${Math.random().toString(36).slice(2, 8).replace(/\d/g, "x")}ov`;
  await createStudent(request, { fullName: name, phone: "998901112373" });
  await openAsTelegram(page, { id: newTgId(), first_name: "Ustoz", username: E2E_OWNER });
  await expect(page).toHaveURL(ADMIN);
  const menu = await openMenu(page);
  // R-06: "Yana" oxirida: Oʻquvchi va Ota-ona sifatida koʻrish, Chiqish
  await expect(menu.getByRole("button")).toHaveText([
    "Oʻquvchi sifatida koʻrish",
    "Ota-ona sifatida koʻrish",
    "Chiqish",
  ]);
  await expect(menu.getByRole("button", { name: "Chiqish" })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "e2e/.results/staff-view-menu.png" });
  await menu.getByRole("button", { name: "Oʻquvchi sifatida koʻrish" }).click();

  await expect(page).toHaveURL(MINIAPP);
  const bar = page.getByRole("group", { name: "Koʻrinish" });
  await expect(bar.getByRole("button")).toHaveText(["Admin", "Oʻquvchi", "Ota-ona"]);
  await expect(bar.getByRole("button", { name: "Oʻquvchi" })).toHaveAttribute("aria-pressed", "true");
  const nav = page.getByRole("navigation", { name: "Pastki menyu" });
  await expect(nav.getByRole("link", { name: "AI yordamchi" })).toBeVisible();
  // Token manzil satrida qolmaydi
  expect(page.url()).not.toContain("view=");
  await page.screenshot({ path: "e2e/.results/staff-view-student.png" });
  // Yangilansa ham shu ko'rinishda qoladi
  await page.reload();
  await expect(nav.getByRole("link", { name: "AI yordamchi" })).toBeVisible();

  // Almashganda sahifa qayta yuklanmaydi
  await page.evaluate(() => Object.assign(window, { sameDocument: true }));
  await bar.getByRole("button", { name: "Ota-ona" }).click();
  await expect(nav.getByRole("link")).toHaveText(["Farzandim", "Ustoz", "Profil"]);
  // T-378 (BR-S05): xodimga "Farzand ulanmagan" va farzand ulash yo'riqnomasi chiqmaydi
  await expect(page.getByText("Farzand ulanmagan")).toHaveCount(0);
  await nav.getByRole("link", { name: "Profil" }).click();
  await expect(page.getByTestId("parent-children")).toContainText("Oʻquvchini Farzandim sahifasida tanlang");
  await expect(page.getByTestId("parent-add")).toHaveCount(0);
  await expect(page.getByText("ulanmagan")).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/staff-view-parent-profile.png" });
  await nav.getByRole("link", { name: "Farzandim" }).click();

  // Istalgan o'quvchi shu yerning o'zida tanlanadi; boshqa ko'rinishga o'tib qaytsa ham joyida
  const search = page.getByRole("textbox", { name: "Oʻquvchini qidirish" });
  await expect(search).toBeVisible();
  await search.fill(name);
  await expect(page.getByRole("list", { name: "Topilgan oʻquvchilar" })).toContainText(name);
  expect(await violations(page, "ota-ona tanlash")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/staff-view-search.png" });
  await page.getByRole("button", { name: new RegExp(name) }).click();
  const child = page.getByTestId("child");
  await expect(child.getByRole("heading", { name })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/staff-view-parent.png" });
  await bar.getByRole("button", { name: "Oʻquvchi" }).click();
  await expect(nav.getByRole("link", { name: "AI yordamchi" })).toBeVisible();
  await bar.getByRole("button", { name: "Ota-ona" }).click();
  await expect(child.getByRole("heading", { name })).toBeVisible();
  expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
  await page.reload();
  await expect(child.getByRole("heading", { name })).toBeVisible();

  await bar.getByRole("button", { name: "Admin" }).click();
  await expect(page).toHaveURL(ADMIN);
  await expect(adminShell(page)).toBeVisible();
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
  await page.route("**/assets/telegram-web-app-*.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: "" }),
  );
  await loginAdmin(page, request, `students/${u.id}?tab=parents`);
  await page.getByRole("button", { name: "Ota-ona koʻradigan sahifani ochish" }).click();
  await expect(page).toHaveURL(MINIAPP);
  const child = page.getByTestId("child");
  await expect(child).toContainText("Korinish Farzand");
  await expect(child.getByTestId("child-access")).toBeVisible();
  await expect(page.getByRole("link", { name: "Toʻlov qilish" })).toHaveCount(0);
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
    page.getByRole("navigation", { name: "Pastki menyu" }).getByRole("link", { name: "AI yordamchi" }),
  ).toBeVisible();
  await expect(page.getByTestId("staff-view")).toHaveCount(0);
});

test("T-378, BR-A07: oʻquvchilarni koʻra olmaydigan yordamchiga ota-ona koʻrinishi taklif qilinmaydi", async ({
  page,
}) => {
  const tg = newTgId();
  const prisma = new PrismaClient();
  const u = await prisma.user.create({
    data: { telegramId: BigInt(tg), firstName: "Yordamchi", role: "ASSISTANT", permissions: ["GROUPS"] },
  });
  try {
    await openAsTelegram(page, { id: tg, first_name: "Yordamchi" });
    await expect(page).toHaveURL(ADMIN);
    const menu = await openMenu(page);
    await expect(menu.getByRole("button")).toHaveText(["Oʻquvchi sifatida koʻrish", "Chiqish"]);
    await menu.getByRole("button", { name: "Oʻquvchi sifatida koʻrish" }).click();
    await expect(page).toHaveURL(MINIAPP);
    await expect(page.getByRole("group", { name: "Koʻrinish" }).getByRole("button")).toHaveText([
      "Admin",
      "Oʻquvchi",
    ]);
  } finally {
    await prisma.user.delete({ where: { id: u.id } }).catch(() => undefined);
    await prisma.$disconnect();
  }
});

test("BR-A07: ega oʻquvchi ilovasini aynan oʻquvchidek koʻradi: tasma, faqat oʻqish, jurnal, 390px", async ({
  page,
  request,
}) => {
  const name = `Haqiqiy ${Math.random().toString(36).slice(2, 8).replace(/\d/g, "x")}ov`;
  const s = await createStudent(request, { fullName: name, phone: "998901112399" });
  const prisma = new PrismaClient();
  const u = await prisma.user.findUniqueOrThrow({ where: { telegramId: BigInt(s.tg) } });
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/assets/telegram-web-app-*.js", (r) =>
      r.fulfill({ contentType: "text/javascript", body: "" }),
    );
    await loginAdmin(page, request, `students/${u.id}`);
    await page.getByTestId("open-as-student").click();
    await expect(page).toHaveURL(MINIAPP);
    const banner = page.getByTestId("read-only-banner");
    await expect(banner).toContainText(`👁 Koʻrish rejimi: ${name}`);
    await expect(banner.getByRole("button", { name: "chiqish" })).toBeVisible();
    // Oʻquvchining oʻz ilovasi: ota-ona/rol almashtirgichi yoʻq
    await expect(page.getByTestId("staff-view")).toHaveCount(0);
    await expect(page.getByTestId("hero")).toBeVisible();
    await page.reload();
    await expect(banner).toContainText(name);
    await page.screenshot({ path: "e2e/.results/staff-view-read-only-390.png" });

    // Yozuvchi amal serverda bloklanadi: xabar yuborib boʻlmaydi
    await page.goto("http://127.0.0.1:5190/messages");
    await expect(page.getByText("Koʻrish rejimida xabar yuborilmaydi.")).toBeVisible();
    expect(await prisma.directMessage.count({ where: { userId: u.id } })).toBe(0);
    const log = await prisma.auditLog.findMany({ where: { action: "staff.view_student", entityId: u.id } });
    expect(log).toHaveLength(1);

    await banner.getByRole("button", { name: "chiqish" }).click();
    await expect(page).toHaveURL(ADMIN);
  } finally {
    await prisma.$disconnect();
  }
});
