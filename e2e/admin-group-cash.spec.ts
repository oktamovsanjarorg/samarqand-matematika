import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("BR-B09, T-216: guruh sahifasida kim toʻlamagani koʻrinadi, naqd shu yerda qayd etiladi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  // Ismda raqam bo'lmaydi: vaqt belgisini harflarga aylantiramiz
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  await apiPost(request, "/admin/plans", admin, {
    name: `${E2E_PREFIX}Guruh naqd ${stamp}`,
    priceUzs: 150_000,
    durationDays: 30,
  });
  const names = [`Anvar Naqd${stamp}`, `Bobur Naqd${stamp}`];
  for (const fullName of names) await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Naqd ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  await loginAdmin(page, request, `groups/${g.id}?bolim=oquvchilar`);
  const members = page.getByTestId("members");
  await expect(members.getByRole("heading", { name: /Oʻquvchilar/ })).toContainText("toʻlamagan: 2");
  const anvar = members.getByRole("listitem").filter({ hasText: names[0] });
  await expect(anvar).toContainText("Toʻlov qilinmagan");
  await anvar.getByRole("button", { name: `${names[0]}: naqd toʻlov` }).click();
  const form = anvar.getByTestId("member-cash");
  await form.getByRole("button", { name: `${E2E_PREFIX}Guruh naqd ${stamp} · 30 kun` }).click();
  await page.screenshot({ path: "e2e/.results/admin-group-cash-form.png", fullPage: true });
  await form.getByRole("button", { name: "Qabul qildim, 150 000 soʻm" }).click();
  await expect(form).toContainText("Qayd etildi, obuna ochildi");
  await page.keyboard.press("Escape");
  await expect(anvar).toContainText(/\d{2}\.\d{2} gacha/);
  await expect(members.getByRole("heading", { name: /Oʻquvchilar/ })).toContainText("toʻlamagan: 1");
  await anvar.getByRole("button", { name: `${names[0]}: naqd toʻlov` }).click();
  await page.keyboard.press("Escape");
  await members.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-group-cash.png", fullPage: true });
});

test("T-291, BR-B05: ustoz guruhga oylik narx qo'yadi; naqd to'lov summasi shu narx, tarif almashsa ham", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  await apiPost(request, "/admin/plans", admin, {
    name: `${E2E_PREFIX}Narx ${stamp}`,
    priceUzs: 150_000,
    durationDays: 30,
  });
  const name = `Narxli Oquvchi${stamp}`;
  await createStudent(request, { fullName: name });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Narx ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  // R-07: narx Sozlash bo'limidagi bitta formada
  await loginAdmin(page, request, `groups/${g.id}?bolim=sozlash`);
  const box = page.getByTestId("group-settings");
  await box.getByLabel("Oylik narx, soʻm").fill("320000");
  await box.getByRole("button", { name: "Saqlash" }).click();
  await expect(box).toContainText("Saqlandi: oylik narx 320 000 soʻm");
  await page.screenshot({ path: "e2e/.results/admin-group-price.png", fullPage: true });
  await page.getByRole("tab", { name: "Oʻquvchilar" }).click();

  const row = page.getByTestId("members").getByRole("listitem").filter({ hasText: name });
  await row.getByRole("button", { name: `${name}: naqd toʻlov` }).click();
  const form = row.getByTestId("member-cash");
  await form.getByRole("button", { name: `${E2E_PREFIX}Narx ${stamp} · 30 kun` }).click();
  await expect(form.getByRole("button", { name: "Qabul qildim, 320 000 soʻm" })).toBeVisible();
});
