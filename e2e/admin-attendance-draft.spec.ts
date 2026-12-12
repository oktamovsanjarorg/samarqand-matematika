import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("T-243, BR-G02: qoralama yo'qolmaydi, 'Saqlandi' faqat o'zgarish qolmaganda, belgini olib tashlash", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const names = [`Avval Qoralama${stamp}`, `Keyin Qoralama${stamp}`] as const;
  for (const fullName of names) await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=Qoralama${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Qoralama ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  await loginAdmin(page, request, `attendance?group=${g.id}`);
  const sheet = page.getByTestId("attendance");
  const [first, second] = names;
  const radio = (n: string, s: string) =>
    sheet.getByRole("radiogroup", { name: n, exact: true }).getByRole("radio", { name: s });
  const dirty = sheet.getByTestId("attendance-dirty");
  const save = sheet.getByRole("button", { name: "Saqlash" });
  await expect(save).toBeDisabled();

  // Belgi qo'yib boshqa sanaga o'tib qaytilsa ham, sahifa yangilansa ham qoralama turadi
  await radio(first, "Keldi").click();
  await expect(dirty).toHaveText("Saqlanmagan oʻzgarishlar bor");
  await page.reload();
  await expect(radio(first, "Keldi")).toHaveAttribute("aria-checked", "true");
  await expect(dirty).toBeVisible();

  await save.click();
  await expect(sheet).toContainText("Saqlandi. Oʻquvchilarga va ota-onalariga xabar boradi");
  await expect(dirty).toHaveCount(0);
  await expect(save).toBeDisabled();

  // Saqlangandan keyin o'zgarish: "Saqlandi" yo'qoladi; "Bekor qilish" saqlangan holatga qaytaradi
  await radio(second, "Kelmadi").click();
  await expect(sheet).not.toContainText("Saqlandi");
  await expect(dirty).toBeVisible();
  await sheet.getByRole("button", { name: "Bekor qilish" }).click();
  await expect(radio(second, "Kelmadi")).toHaveAttribute("aria-checked", "false");
  await expect(dirty).toHaveCount(0);

  // Tanlangan holatni qayta bosish belgini olib tashlaydi; saqlangach serverda ham yo'q
  await radio(first, "Keldi").click();
  await expect(radio(first, "Keldi")).toHaveAttribute("aria-checked", "false");
  await page.screenshot({ path: "e2e/.results/admin-attendance-draft.png", fullPage: true });
  // T-356: ro'yxat boshida ham "Saqlash" ekranda; maydonlar 16px (iPhone sahifani kattalashtirmaydi)
  await page.setViewportSize({ width: 390, height: 420 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(save).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "e2e/.results/admin-attendance-sticky.png" });
  expect(await sheet.getByLabel("Sana").evaluate((el) => getComputedStyle(el).fontSize)).toBe("16px");
  await save.click();
  await expect(dirty).toHaveCount(0);
  await page.reload();
  await expect(radio(first, "Keldi")).toHaveAttribute("aria-checked", "false");
  await expect(save).toBeDisabled();
});

test("T-377, BR-G02: qoralamadan keyin guruhdan chiqarilgan o'quvchi saqlashni to'xtatmaydi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const names = [`Qolgan Chiqqan${stamp}`, `Ketgan Chiqqan${stamp}`] as const;
  for (const fullName of names) await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=Chiqqan${stamp}`, { headers: admin });
  const rows = (await found.json()) as { id: string; fullName: string }[];
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Chiqqan ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: rows.map((r) => r.id) });

  await loginAdmin(page, request, `attendance?group=${g.id}`);
  const sheet = page.getByTestId("attendance");
  await sheet.getByRole("button", { name: "Qolganlar keldi" }).click();
  await expect(sheet.getByTestId("attendance-dirty")).toBeVisible();
  // Saqlamasdan turib boshqa xodim bittasini guruhdan chiqaradi; qoralama brauzerda qolgan
  const gone = rows.find((r) => r.fullName === names[1]);
  const del = await request.delete(`${API}/admin/groups/${g.id}/students/${gone?.id}`, { headers: admin });
  expect(del.ok()).toBe(true);
  await page.reload();
  await expect(sheet.getByRole("radiogroup", { name: names[1], exact: true })).toHaveCount(0);
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet).toContainText("Saqlandi. Oʻquvchilarga");
  await expect(sheet.getByTestId("attendance-dirty")).toHaveCount(0);
  await expect(sheet).not.toContainText("guruhda emas");
  await page.screenshot({ path: "e2e/.results/admin-attendance-left.png", fullPage: true });
  await expect(
    sheet.getByRole("radiogroup", { name: names[0], exact: true }).getByRole("radio", { name: "Keldi" }),
  ).toHaveAttribute("aria-checked", "true");
});
