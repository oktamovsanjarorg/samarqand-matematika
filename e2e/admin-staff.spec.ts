import { expect, test, type Locator, type Page } from "@playwright/test";
import { acceptStaffInvite, adminLinkFor, adminShell, createStudent, loginAdmin } from "./api";
import { newTgId } from "./telegram";

/** Ismda faqat harf bo'ladi (BR-S01): vaqtni harflarga aylantiramiz, har ishga tushishda boshqa ism */
const letters = (n: number) =>
  String(n)
    .split("")
    .map((d) => "abcdefghij"[Number(d)])
    .join("");

/** Yordamchi kartasini ochib, "Ruxsatlar" bo'limidan olib tashlaydi */
async function removeFromCard(page: Page, row: Locator, name: string) {
  await row.getByRole("link").click();
  await page.getByRole("tab", { name: "Ruxsatlar" }).click();
  await page.getByRole("button", { name: `${name}: yordamchilikdan olish` }).click();
  await page.getByRole("button", { name: "Olib tashlansinmi?" }).click();
  await expect(page.getByTestId("staff").filter({ hasText: name })).toHaveCount(0);
}

test("T-086, BR-A05: ustoz o'quvchini qidirib yordamchi qiladi va qaytarib oladi", async ({
  page,
  request,
}) => {
  const name = `Yordamchi ${letters(Date.now()).replace(/^./, (c) => c.toUpperCase())}`;
  await createStudent(request, { fullName: name });
  await loginAdmin(page, request, "settings?bolim=yordamchi");

  const staff = page.getByTestId("staff");
  await expect(staff.filter({ hasText: "Ustoz" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Yordamchi qoʻshish" }).click();
  await page.getByLabel("Yordamchi qidirish").fill(name);
  await page
    .getByTestId("staff-candidate")
    .filter({ hasText: name })
    .getByRole("button", { name: "Yordamchi qilish" })
    .click();
  const row = staff.filter({ hasText: name });
  await expect(row).toBeVisible();
  await expect(page.getByLabel("Yordamchi qidirish")).toHaveValue("");
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-staff.png", fullPage: true });

  await removeFromCard(page, row, name);
});

test("T-155: ustoz havola yaratadi, botga hech kirmagan odam uni ochib yordamchi boʻladi", async ({
  page,
  request,
}) => {
  await loginAdmin(page, request, "settings?bolim=yordamchi");
  // Test muhitida getMe yo'q: haqiqiy kod saqlanadi, havolaga bot nomi qo'yiladi
  await page.route("**/api/admin/staff/invite", async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { code: string };
    await route.fulfill({
      response: res,
      json: { ...body, link: `https://t.me/samarqand_e2e_bot?start=s_${body.code}` },
    });
  });
  await page.getByRole("button", { name: "Yordamchi qoʻshish" }).click();
  const card = page.getByTestId("staff-invite");
  await card.getByRole("button", { name: "Havola yaratish" }).click();
  const shown = card.getByTestId("staff-invite-link");
  await expect(shown).toContainText("s_");
  await expect(card).toContainText("Amal qiladi");
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-staff-invite.png", fullPage: true });
  const code = /s_([A-Za-z0-9_-]{22})/.exec((await shown.textContent()) ?? "")?.[1] ?? "";

  // Bot: /start s_<kod> (yangi Telegram foydalanuvchi)
  const name = `Taklif ${letters(Date.now()).replace(/^./, (c) => c.toUpperCase())}`;
  const res = await acceptStaffInvite(request, { id: newTgId(), first_name: name }, code);
  expect(res).toEqual({ status: "ok" });
  await page.reload();
  const row = page.getByTestId("staff").filter({ hasText: name });
  await expect(row).toBeVisible();
  await removeFromCard(page, row, name);
});

test("T-199: ustoz huquqlarni tanlab yordamchi qiladi; yordamchi menyusida faqat shu boʻlimlar", async ({
  page,
  browser,
  request,
}) => {
  const name = `Huquqli ${letters(Date.now()).replace(/^./, (c) => c.toUpperCase())}`;
  const { tg } = await createStudent(request, { fullName: name });
  await loginAdmin(page, request, "settings?bolim=yordamchi");

  // Boshida hammasi belgilangan: faqat "To'lov cheklari" qoladi
  await page.getByRole("button", { name: "Yordamchi qoʻshish" }).click();
  const box = page.getByTestId("staff-new");
  for (const title of ["Kontent", "Testlar", "Oʻquvchilar", "Guruhlar", "AI suhbatlar"])
    await box.getByRole("checkbox", { name: new RegExp(`^${title}`) }).uncheck();
  await expect(box.getByRole("checkbox", { name: /^Toʻlov cheklari/ })).toBeChecked();
  await page.getByLabel("Yordamchi qidirish").fill(name);
  await page
    .getByTestId("staff-candidate")
    .filter({ hasText: name })
    .getByRole("button", { name: "Yordamchi qilish" })
    .click();
  const row = page.getByTestId("staff").filter({ hasText: name });
  await expect(row.getByTestId("staff-permissions")).toHaveText("Toʻlov cheklari");

  // Keyin o'zgartirish: o'quvchilar bo'limi ham beriladi
  await row.getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-staff-card.png", fullPage: true });
  await page.getByRole("tab", { name: "Ruxsatlar" }).click();
  await page.getByRole("checkbox", { name: /^Oʻquvchilar/ }).check();
  await page.screenshot({ path: "e2e/.results/admin-staff-permissions.png", fullPage: true });
  await page.getByRole("button", { name: "Saqlash" }).click();
  await page.getByRole("link", { name: /Yordamchilar/ }).click();
  await expect(row.getByTestId("staff-permissions")).toHaveText("Oʻquvchilar, Toʻlov cheklari");

  // Yordamchi o'z panelida faqat ruxsat berilgan bo'limlarni ko'radi
  const helper = await browser.newPage({ viewport: page.viewportSize() ?? undefined });
  await helper.goto(await adminLinkFor(request, tg));
  await expect(adminShell(helper)).toBeVisible();
  // R-06: telefonda pastki tablar huquq bo'yicha, kompyuterda yon menyu
  const bottom = helper.getByRole("navigation", { name: "Pastki menyu" });
  const mobile = await bottom.isVisible();
  const nav = mobile ? bottom : helper.getByRole("navigation", { name: "Boʻlimlar" });
  await expect(nav.getByRole("link", { name: "Toʻlovlar", exact: true })).toBeVisible();
  const students = mobile ? "Oʻquvchilar" : "Bot foydalanuvchilar";
  await expect(nav.getByRole("link", { name: students, exact: true })).toBeVisible();
  for (const hidden of ["Kontent", "Haftalik", "Guruhlar", "Sozlamalar"])
    await expect(helper.getByRole("link", { name: hidden, exact: true })).toHaveCount(0);
  await helper.screenshot({ path: "e2e/.results/admin-assistant-nav.png", fullPage: true });
  // Bosh sahifada yopiq bo'limlarga havola (maslahat, kutayotgan ish) yo'q
  await expect(helper.locator('main a[href*="/admin/content"], main a[href*="/admin/weekly"]')).toHaveCount(
    0,
  );
  await helper.close();

  await removeFromCard(page, row, name);
});
