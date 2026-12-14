import { expect, test, type Locator } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { violations } from "./axe";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
/** T-368: pastki panelda to'rt ish; AI yordamchi faqat menyuda */
const ORDER = ["Bosh sahifa", "Oʻquvchilar", "Davomat", "Toʻlovlar"];
const MENU = [
  "Bosh sahifa",
  "Bot foydalanuvchilar",
  "Xabarlar",
  "Davomat",
  "Toʻlovlar",
  "Testlar",
  "Offline testlar",
];

/** Havolalar nomi (badge soni aria-hidden, nomga kirmaydi) shu tartibda */
async function expectOrder(links: Locator, order: string[], count?: number) {
  if (count !== undefined) await expect(links).toHaveCount(count);
  for (const [i, label] of order.entries()) await expect(links.nth(i)).toHaveAccessibleName(label);
}

test("T-209: menyu va pastki panel tartibi, Davomat bo'limida guruh tanlab belgilash", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const name = `Pastki Davomat${stamp}`;
  await createStudent(request, { fullName: name });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const groupName = `${E2E_PREFIX}Pastki ${stamp}`;
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: groupName });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  // Telefon: pastki panelda besh bo'lim, shu tartibda
  await loginAdmin(page, request, "");
  const bottom = page.getByRole("navigation", { name: "Pastki menyu" });
  await expectOrder(bottom.getByRole("link"), ORDER, ORDER.length);
  await expect(bottom.getByRole("link", { name: "Bosh sahifa" })).toHaveClass(/text-brand/);
  await page.screenshot({ path: "e2e/.results/admin-bottom-nav.png" });

  await bottom.getByRole("link", { name: "Davomat" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Davomat" })).toBeVisible();
  await expect(bottom.getByRole("link", { name: "Davomat" })).toHaveClass(/text-brand/);
  await page.getByRole("group", { name: "Guruh" }).getByRole("button", { name: groupName }).click();
  const sheet = page.getByTestId("attendance");
  await expect(sheet.getByRole("heading", { name: groupName })).toBeVisible();
  await sheet.getByRole("button", { name: "Qolganlar keldi" }).click();
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet).toContainText("Saqlandi");
  await expect(page).toHaveURL(new RegExp(`group=${g.id}`));
  await page.screenshot({ path: "e2e/.results/admin-attendance-page.png", fullPage: true });

  // Telefondagi menyuda ham shu tartib boshida
  await page.getByRole("button", { name: "Menyu", exact: true }).click();
  const menu = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expectOrder(menu.getByRole("link"), MENU);
  // T-368: menyu chapdan chiqadi; AI yordamchi shu yerda
  const drawer = page.getByRole("dialog", { name: "Menyu" }).locator("div.absolute");
  expect((await drawer.boundingBox())?.x).toBe(0);
  await expect(menu.getByRole("link", { name: "AI yordamchi" })).toBeVisible();
  // "Boshqa" yig'ilgan: ochilsa Ota-onalar ko'rinadi
  await expect(menu.getByRole("link", { name: "Ota-onalar" })).toHaveCount(0);
  await menu.getByRole("button", { name: "Boshqa" }).click();
  await expect(menu.getByRole("link", { name: "Ota-onalar" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-drawer.png" });
  await page.getByRole("button", { name: "Yopish", exact: true }).click();
  // Eng tor telefon
  await page.setViewportSize({ width: 360, height: 740 });
  await page.screenshot({ path: "e2e/.results/admin-bottom-nav-360.png" });

  // Kompyuter: yon panel boshida ham shu tartib, pastki panel yo'q
  await page.setViewportSize({ width: 1366, height: 860 });
  await expect(bottom).toBeHidden();
  const side = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expectOrder(side.getByRole("link"), MENU);
  await page.screenshot({ path: "e2e/.results/admin-side-nav.png" });
});

test("T-371, T-373: ko'rinish almashtirish va chiqish menyu ostida: past ekranda ham, yig'ilgan panelda ham ko'rinadi", async ({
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
  // Eng tor telefonda uch tugma bir qatorga sig'adi
  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByRole("button", { name: "Menyu", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "Menyu" });
  const boxes = await Promise.all(
    ["Oʻquvchi", "Ota-ona", "Chiqish"].map((n) => menu.getByRole("button", { name: n }).boundingBox()),
  );
  expect(new Set(boxes.map((b) => b?.y)).size).toBe(1);
  const panel = await menu.locator("div.absolute").boundingBox();
  const last = boxes[2];
  expect((last?.x ?? 999) + (last?.width ?? 0)).toBeLessThanOrEqual(panel?.width ?? 0);
  await page.screenshot({ path: "e2e/.results/admin-drawer-320.png" });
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
