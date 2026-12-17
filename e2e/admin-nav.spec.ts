import { expect, test, type Locator } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { violations } from "./axe";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const ADMIN = "http://127.0.0.1:5191/admin";
/** R-06 (panel-01): pastki panelda besh tab; Davomat alohida tab emas */
const TABS = ["Bugun", "Guruhlar", "Oʻquvchilar", "Toʻlovlar", "Yana"];
/** R-06 (panel-02): yon menyu */
const SIDE = [
  "Bugun",
  "Guruhlar",
  "Bot foydalanuvchilar",
  "Toʻlovlar",
  "Xabarlar",
  "Testlar",
  "Offline testlar",
  "Statistika",
  "Eʼlon yuborish",
  "AI yordamchi",
  "Ota-onalar",
  "Sozlamalar",
  "Axlat qutisi",
];

/** Havolalar nomi (badge soni aria-hidden, nomga kirmaydi) shu tartibda */
async function expectOrder(links: Locator, order: string[]) {
  await expect(links).toHaveCount(order.length);
  for (const [i, label] of order.entries()) await expect(links.nth(i)).toHaveAccessibleName(label);
}

test("R-06: pastki 5 tab, Yana sahifasi va kompyuterdagi yon menyu", async ({ page, request }) => {
  await loginAdmin(page, request, "");
  const bottom = page.getByRole("navigation", { name: "Pastki menyu" });
  await expectOrder(bottom.getByRole("link"), TABS);
  await expect(bottom.getByRole("link", { name: "Bugun" })).toHaveAttribute("aria-current", "page");
  // Telefonda tepa panel yo'q: sarlavha sahifaning o'zida
  await expect(page.getByRole("heading", { level: 1, name: "Bugun" })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Menyu", exact: true })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-bottom-nav.png" });

  await bottom.getByRole("link", { name: "Yana" }).click();
  await expect(page).toHaveURL(/\/admin\/more$/);
  await expect(page.getByRole("heading", { level: 1, name: "Yana" })).toBeVisible();
  await expect(bottom.getByRole("link", { name: "Yana" })).toHaveAttribute("aria-current", "page");
  const more = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expectOrder(
    more.getByRole("link"),
    SIDE.slice(4).filter((l) => l !== "Toʻlovlar"),
  );
  await expect(page.getByRole("button", { name: "Chiqish" })).toBeVisible();
  expect(await violations(page, "Yana")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/admin-more.png", fullPage: true });
  await more.getByRole("link", { name: "Statistika" }).click();
  await expect(page).toHaveURL(/\/admin\/stats$/);
  await expect(bottom.getByRole("link", { name: "Yana" })).toHaveAttribute("aria-current", "page");

  // Eng tor telefon: besh tab sig'adi, sahifa yonga kengaymaydi
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${ADMIN}/`);
  await expect(bottom.getByRole("link")).toHaveCount(5);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.screenshot({ path: "e2e/.results/admin-bottom-nav-320.png" });

  // Kompyuter: yon menyu, pastki panel yo'q
  await page.setViewportSize({ width: 1366, height: 860 });
  await expect(bottom).toBeHidden();
  const side = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expectOrder(side.getByRole("link"), SIDE);
  await page.screenshot({ path: "e2e/.results/admin-side-nav.png" });
});

test("R-06: eski manzillar ishlaydi: Davomat Guruhlar tabida, bot tugmalari kerakli sahifani ochadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  await createStudent(request, { fullName: `Eski Manzil${stamp}` });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const groupName = `${E2E_PREFIX}Eski ${stamp}`;
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: groupName });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  await loginAdmin(page, request, `attendance?group=${g.id}`);
  const bottom = page.getByRole("navigation", { name: "Pastki menyu" });
  await expect(page.getByRole("heading", { level: 1, name: "Davomat" })).toBeVisible();
  await expect(bottom.getByRole("link", { name: "Guruhlar" })).toHaveAttribute("aria-current", "page");
  const sheet = page.getByTestId("attendance");
  await expect(sheet.getByRole("heading", { name: groupName })).toBeVisible();
  await sheet.getByRole("button", { name: "Qolganlar keldi" }).click();
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet).toContainText("Saqlandi");

  // Botdagi boshqa tugmalar (notify.adminButton) va qaysi tab yonadi
  const cases: [string, RegExp, string][] = [
    ["parents", /Ota-ona/, "Oʻquvchilar"],
    ["payments?view=cheklar", /Toʻlov/, "Toʻlovlar"],
    ["students", /Bot foydalanuvchilar/, "Oʻquvchilar"],
    ["messages", /Xabarlar/, "Yana"],
    ["more", /Yana/, "Yana"],
  ];
  for (const [path, heading, tab] of cases) {
    await page.goto(`${ADMIN}/${path}`);
    await expect(page.getByRole("heading", { level: 1 }).first(), path).toContainText(heading);
    await expect(bottom.getByRole("link", { name: tab, exact: true }), path).toHaveAttribute(
      "aria-current",
      "page",
    );
  }

  // Kompyuterda davomat sahifasida yon menyuda Guruhlar yonadi
  await page.setViewportSize({ width: 1366, height: 860 });
  await page.goto(`${ADMIN}/attendance?group=${g.id}`);
  const side = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expect(side.getByRole("link", { name: "Guruhlar", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("T-371, T-373: kompyuterda ko'rinish almashtirish va chiqish menyu ostida: past ekranda ham, yig'ilgan panelda ham ko'rinadi", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1366, height: 600 });
  await loginAdmin(page, request, "attendance");
  const views = page.getByRole("group", { name: "Ilovani koʻrish" });
  const logout = page.getByRole("button", { name: "Chiqish" });
  await expect(views.getByRole("button")).toHaveText(["Oʻquvchi", "Ota-ona"]);
  await expect(views).toBeInViewport({ ratio: 1 });
  await expect(logout).toBeInViewport({ ratio: 1 });
  expect(await violations(page, "yon panel")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/admin-side-views.png" });
  await page.getByRole("button", { name: "Menyuni yigʻish" }).click();
  await expect(views.getByRole("button", { name: "Ota-ona" })).toBeInViewport({ ratio: 1 });
  await expect(logout).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "e2e/.results/admin-side-views-compact.png" });
  await page.getByRole("button", { name: "Menyuni yoyish" }).click();
});

test("pastki panel: bo'lim bo'lagi sekin kelsa ham bosish darhol javob beradi (skelet), keyin sahifa ochiladi", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Sekin mobil tarmoq: O'quvchilar bo'lagi (oldindan yuklash ham) 2,5 soniyada keladi
  await page.route("**/src/pages/StudentsPage.tsx*", async (r) => {
    await new Promise((done) => setTimeout(done, 2500));
    await r.continue();
  });
  await loginAdmin(page, request);
  const nav = page.getByRole("navigation", { name: "Pastki menyu" });
  await nav.getByRole("link", { name: "Oʻquvchilar" }).click();
  // Eski sahifa qotib turmaydi: skelet 0,7 soniya ichida
  await expect(page.getByRole("main").locator('[aria-busy="true"]')).toBeVisible({ timeout: 700 });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Bot foydalanuvchilar", {
    timeout: 10_000,
  });
});
