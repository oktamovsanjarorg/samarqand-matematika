import { expect, test, type Locator } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const ORDER = ["Bosh sahifa", "Oʻquvchilar", "Davomat", "Toʻlovlar", "AI yordamchi"];
/** Menyuda Xabarlar ham bor (T-359), pastki panelda joy beshta */
const MENU = [...ORDER.slice(0, 4), "Xabarlar", "AI yordamchi"];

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
  await page.getByRole("button", { name: "Yopish", exact: true }).click();
  // Eng tor telefon: besh tugma sig'adi
  await page.setViewportSize({ width: 360, height: 740 });
  await page.screenshot({ path: "e2e/.results/admin-bottom-nav-360.png" });

  // Kompyuter: yon panel boshida ham shu tartib, pastki panel yo'q
  await page.setViewportSize({ width: 1366, height: 860 });
  await expect(bottom).toBeHidden();
  const side = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expectOrder(side.getByRole("link"), MENU);
  await page.screenshot({ path: "e2e/.results/admin-side-nav.png" });
});
