import { expect, test, type Page } from "@playwright/test";
import { adminHeaders, adminNav, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

/** t1219: ism ostida holat belgilari (botda, ota-ona) va «ota-onasi ulanmagan» filtri */
async function checkMemberTags(page: Page) {
  const members = page.getByTestId("members");
  const tags = members.getByTestId("member-tags").first();
  await expect(tags.locator("[data-mark=bot]")).toBeVisible();
  await expect(tags.locator("[data-mark=parent]")).toHaveText("ota-ona ulanmagan");
  const filter = members.getByTestId("filter-no-parent");
  await expect(filter).toContainText("(2)");
  await filter.click();
  await expect(members).toContainText("Guruhli Oquvchi");
  await filter.click();
  for (const w of [390, 1440]) {
    await page.setViewportSize({ width: w, height: 900 });
    await expect(members.locator("li").first()).toBeVisible();
    await page.screenshot({ path: `e2e/.results/admin-group-members-${w}.png` });
  }
}

test("T-054, T-269, R-07: ustoz guruh tuzadi, o'quvchini qidirib qo'shadi va chiqaradi", async ({
  page,
  request,
}) => {
  const name = `${E2E_PREFIX}Guruh ${Date.now()}`;
  await createStudent(request, { groupless: true, fullName: "Guruhli Oquvchi", phone: "998901112261" });
  await createStudent(request, { groupless: true, fullName: "Ikkinchi Talaba", phone: "998901112262" });
  await loginAdmin(page, request, "groups");
  // R-07: "+" pastdan oyna ochadi; jadval kunlarni bosib tanlashdan yasaladi
  await page.getByRole("button", { name: "Yangi guruh" }).click();
  const sheet = page.getByTestId("new-group");
  await sheet.getByLabel("Guruh nomi").fill(name);
  // T-269: tizim jadvalni qanday tushungani tanlayotganda ko'rinadi
  await expect(sheet.getByTestId("schedule-hint")).toHaveText(
    "Jadval yozilmasa, davomat olinmagani eslatilmaydi",
  );
  const days = sheet.getByRole("group", { name: "Dars kunlari" });
  for (const d of ["Du", "Ch", "Ju"]) await days.getByRole("button", { name: d, exact: true }).click();
  await sheet.getByLabel("Vaqti").fill("14:00");
  await expect(sheet.getByTestId("schedule-hint")).toHaveText(
    "Dars kunlari: dushanba, chorshanba, juma · 14:00",
  );
  await page.screenshot({ path: "e2e/.results/admin-group-new.png" });
  await sheet.getByRole("button", { name: "Guruh ochish" }).click();
  await expect(sheet).toHaveCount(0);
  const row = page.getByTestId("group").filter({ hasText: name });
  await expect(row).toContainText("0 oʻquvchi");
  await expect(row).toContainText("14:00");
  await page.screenshot({ path: "e2e/.results/admin-groups.png", fullPage: true });
  await row.click();
  await expect(page.getByText("Dushanba, chorshanba, juma 14:00")).toBeVisible();
  await page.getByRole("tab", { name: "Oʻquvchilar" }).click();

  await page.getByLabel("Oʻquvchini qidirish").fill("Guruhli");
  const candidate = page.getByTestId("candidate").filter({ hasText: "Guruhli Oquvchi" }).first();
  await candidate.getByRole("button", { name: "Qoʻshish" }).click();
  const members = page.getByTestId("members");
  await expect(members).toContainText("Oʻquvchilar (1)");
  await expect(members).toContainText("Guruhli Oquvchi");
  await expect(page.getByText("Topilganlar shu guruhda")).toBeVisible();
  await page.getByLabel("Oʻquvchini qidirish").fill("Ikkinchi Talaba");
  await page
    .getByTestId("candidate")
    .filter({ hasText: "Ikkinchi Talaba" })
    .first()
    .getByRole("button", { name: "Qoʻshish" })
    .click();
  await expect(members).toContainText("Oʻquvchilar (2)");
  await page.screenshot({ path: "e2e/.results/admin-group.png", fullPage: true });

  await checkMemberTags(page);

  await adminNav(page, "Bot foydalanuvchilar");
  await page.getByPlaceholder("Ism, username yoki telefon").fill("Guruhli");
  await expect(page.getByTestId("student").filter({ hasText: "Guruhli Oquvchi" }).first()).toContainText(
    name,
  );

  await adminNav(page, "Guruhlar");
  await row.click();
  await page.getByRole("tab", { name: "Oʻquvchilar" }).click();
  await page.getByLabel("Guruhli Oquvchini guruhdan chiqarish").click();
  await page.getByLabel("Ikkinchi Talabani guruhdan chiqarish").click();
  await expect(members).toContainText("Oʻquvchilar (0)");
});

test("T-055, T-108, BR-G02: ustoz guruh davomatini belgilaydi va saqlaydi", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  // Ismda raqam bo'lmaydi: vaqt belgisini harflarga aylantiramiz
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const names = [`Ali Davomat${stamp}`, `Vali Davomat${stamp}`];
  for (const fullName of names) await createStudent(request, { groupless: true, fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Davomat ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  await loginAdmin(page, request, `groups/${g.id}`);
  const sheet = page.getByTestId("attendance");
  await expect(sheet.getByTestId("attendance-row")).toHaveCount(2);
  await sheet
    .getByRole("radiogroup", { name: names[0], exact: true })
    .getByRole("radio", { name: "Kelmadi", exact: true })
    .click();
  await sheet.getByRole("button", { name: "Qolganlar keldi" }).click();
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet).toContainText("Saqlandi");
  await page.screenshot({ path: "e2e/.results/admin-attendance.png", fullPage: true });

  await page.reload();
  const row = sheet.getByRole("radiogroup", { name: names[1], exact: true });
  await expect(row.getByRole("radio", { name: "Keldi", exact: true })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(
    sheet
      .getByRole("radiogroup", { name: names[0], exact: true })
      .getByRole("radio", { name: "Kelmadi", exact: true }),
  ).toHaveAttribute("aria-checked", "true");

  // T-108: oylik jadvalda bugungi belgi va jami sonlar; Excel'ga yuklab olinadi
  // R-07: oylik panjara alohida ko'rinishda
  await page.getByRole("button", { name: "Oylik jadval" }).click();
  const month = page.getByLabel("Oylik davomat");
  const first = month.getByTestId("month-row").filter({ hasText: names[0] });
  await expect(first.getByRole("button", { name: /: Kelmadi$/ })).toHaveAttribute("data-cell", "miss");
  await expect(month.getByTestId("month-row")).toHaveCount(2);
  await month.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-attendance-month.png" });
  const download = page.waitForEvent("download");
  await month.getByRole("button", { name: "Excelʼga yuklab olish" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/davomat \d{4}-\d{2}\.xlsx$/);
});

test("T-188, T-261: ustoz guruhni oqibatlarini o'qib o'chiradi va axlat qutisidan tiklaydi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const name = `${E2E_PREFIX}Ochiriladigan ${stamp}`;
  const student = `Qoldi Guruhsiz${stamp}`;
  await createStudent(request, { groupless: true, fullName: student });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  await loginAdmin(page, request, `groups/${g.id}?bolim=sozlash`);
  await expect(page.getByRole("tab", { name: "Sozlash" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Guruhni oʻchirish" }).click();
  const confirm = page.getByTestId("delete-group");
  await expect(confirm).toContainText("1 ta oʻquvchi guruhsiz qoladi");
  await expect(confirm).toContainText("axlat qutisida turadi, istalgan payt tiklash mumkin");
  await page.screenshot({ path: "e2e/.results/admin-group-delete.png", fullPage: true });
  await confirm.getByRole("button", { name: "Ha, oʻchirish" }).click();
  await expect(page).toHaveURL(/\/admin\/groups$/);
  await expect(page.getByTestId("group").filter({ hasText: name })).toHaveCount(0);

  await adminNav(page, "Bot foydalanuvchilar");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(stamp);
  await expect(page.getByTestId("student").filter({ hasText: student })).toContainText("guruhsiz");

  // T-261: axlat qutisidan o'quvchisi bilan qaytadi
  await page.goto("http://127.0.0.1:5191/admin/trash");
  const row = page.getByTestId("trash-row").filter({ hasText: name });
  await expect(row).toContainText("Guruh");
  await row.getByRole("button", { name: "Tiklash" }).click();
  await expect(row).toBeHidden();
  await page.goto(`http://127.0.0.1:5191/admin/groups/${g.id}`);
  await expect(page.getByText(student).first()).toBeVisible();
});

test("T-204: o'quvchi kartasida guruhni almashtirish va olib tashlash", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  const gName = `${E2E_PREFIX}Karta guruh ${Date.now()}`;
  await apiPost(request, "/admin/groups", admin, { name: gName });
  const name = `Kartali Oquvchi${Date.now().toString(36).replace(/\d/g, "x")}`;
  await createStudent(request, { groupless: true, fullName: name, phone: "998901112262" });
  await loginAdmin(page, request, "students?filter=new");
  await page
    .getByTestId("newcomer")
    .filter({ hasText: name })
    .getByRole("button", { name: "Guruhsiz qabul qilish" })
    .click();
  await page.getByTestId("back-link").click();
  await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
  await page.getByTestId("student").filter({ hasText: name }).getByRole("link").click();

  await page.getByRole("tab", { name: "Oila" }).click();
  await page.getByRole("button", { name: /^Guruhini almashtirish/ }).click();
  const select = page.getByLabel("Guruh", { exact: true });
  await expect(select).toHaveValue("");
  await select.selectOption({ label: gName });
  await expect(select).toBeEnabled();
  await page.screenshot({ path: "e2e/.results/admin-student-group.png" });
  await page.reload();
  await page.getByRole("button", { name: /^Guruhini almashtirish/ }).click();
  await expect(page.getByLabel("Guruh", { exact: true }).locator("option:checked")).toHaveText(gName);

  await page.getByLabel("Guruh", { exact: true }).selectOption({ label: "Guruhsiz" });
  await expect(page.getByLabel("Guruh", { exact: true })).toBeEnabled();
  await page.reload();
  await page.getByRole("button", { name: /^Guruhini almashtirish/ }).click();
  await expect(page.getByLabel("Guruh", { exact: true })).toHaveValue("");
});

test("T-205: guruhdan o'quvchiga o'tib orqaga qaytish, kartadan guruhga o'tish", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const gName = `${E2E_PREFIX}Nav guruh ${Date.now()}`;
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: gName });
  const name = `Navli Oquvchi${Date.now().toString(36).replace(/\d/g, "x")}`;
  await createStudent(request, { groupless: true, fullName: name, phone: "998901112263" });
  const found = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(name)}`, {
    headers: admin,
  });
  const [row] = (await found.json()) as { id: string }[];
  await apiPost(request, `/admin/students/${row?.id}/accept`, admin, { groupId: g.id });
  await loginAdmin(page, request, `groups/${g.id}`);
  await page.getByRole("tab", { name: "Oʻquvchilar" }).click();
  await page.getByTestId("members").getByRole("link", { name }).click();
  await expect(page).toHaveURL(new RegExp(`/students/${row?.id}`));
  const back = page.getByTestId("back-link");
  await expect(back).toHaveText(gName);
  await page.getByRole("tab", { name: "Natija" }).click();
  await expect(back).toHaveText(gName);
  await page.screenshot({ path: "e2e/.results/admin-nav-back.png" });
  await back.click();
  // R-07: qaytilganda o'sha bo'lim ochiladi
  await expect(page).toHaveURL(new RegExp(`/groups/${g.id}\\?bolim=oquvchilar$`));
  await expect(page.getByRole("tab", { name: "Oʻquvchilar" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("back-link")).toHaveText("Guruhlar");

  await page.goto(`http://127.0.0.1:5191/admin/students/${row?.id}`);
  await expect(page.getByTestId("back-link")).toHaveText("Bot foydalanuvchilar");
  await page.getByTestId("student").getByRole("link", { name: gName }).click();
  await expect(page).toHaveURL(new RegExp(`/groups/${g.id}$`));
  await expect(page.getByTestId("back-link")).toHaveText(name);
  await page.getByTestId("back-link").click();
  await expect(page).toHaveURL(new RegExp(`/students/${row?.id}$`));
});
