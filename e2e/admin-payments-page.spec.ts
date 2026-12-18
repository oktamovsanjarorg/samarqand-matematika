import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("T-220, BR-B09: to'lovlar sahifasida statistika, o'quvchini qidirib naqd kiritish va filtr", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  // Ismda raqam bo'lmaydi: vaqt belgisini harflarga aylantiramiz
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  await apiPost(request, "/admin/plans", admin, {
    name: `${E2E_PREFIX}Sahifa ${stamp}`,
    priceUzs: 150_000,
    durationDays: 30,
  });
  const names = [`Dilshod Sahifa${stamp}`, `Elyor Sahifa${stamp}`];
  for (const fullName of names) await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  for (const id of ids) await apiPost(request, `/admin/students/${id}/accept`, admin, {});
  // To'lovlar ro'yxatida faqat guruhdagi o'quvchilar
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Sahifa ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  await loginAdmin(page, request, "payments");
  await expect(page.getByLabel("Toʻlovlar statistikasi")).toContainText("Shu oy tushumi");
  await page.getByRole("button", { name: "Toʻlov kiritish" }).click();
  const search = page.getByLabel("Oʻquvchini qidirish");
  await expect(search).toBeFocused();
  const rows = page.getByTestId("pay-student");
  await search.fill(`Sahifa${stamp}`);
  await expect(rows).toHaveCount(2);
  await search.fill(names[0] ?? "");
  await expect(rows).toHaveCount(1);
  const row = rows.first();
  await expect(row).toContainText("Toʻlov qilinmagan");
  await row.getByRole("button", { name: `${names[0]}: naqd toʻlov` }).click();
  const form = row.getByTestId("member-cash");
  await form.getByRole("button", { name: `${E2E_PREFIX}Sahifa ${stamp} · 30 kun` }).click();
  await page.screenshot({ path: "e2e/.results/admin-payments-page-form.png", fullPage: true });
  await form.getByRole("button", { name: "Qabul qildim, 150 000 soʻm" }).click();
  await expect(form).toContainText("Qayd etildi, obuna ochildi");
  await page.keyboard.press("Escape");
  await expect(row).toContainText(/Oxirgi toʻlov: \d{2}\.\d{2}\.\d{4}, 150 000 soʻm naqd/);
  await expect(row).toContainText(/\d{2}\.\d{2} gacha/);

  // Filtr: kim to'lamagan, kim to'lagan (URL'da qoladi)
  await search.fill(`Sahifa${stamp}`);
  await page.getByRole("tab", { name: "Toʻlamagan", exact: true }).click();
  await expect(page).toHaveURL(/filter=unpaid/);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(names[1] ?? "");
  await page.getByRole("tab", { name: "Toʻlagan", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(names[0] ?? "");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "e2e/.results/admin-payments-page.png", fullPage: true });

  // Cheklar navbati alohida tabda (botdagi havola ?view=cheklar)
  await page.getByRole("tab", { name: /^Cheklar/ }).click();
  await expect(page).toHaveURL(/view=cheklar/);
  await expect(page.getByRole("tab", { name: "Kutilmoqda" })).toBeVisible();
});
