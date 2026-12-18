import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

// T-220 (Sanjar skrinshoti, 2026-12-15): telefonda to'lovlar qatori so'zma-so'z sinmaydi,
// qarz holati ism ostida, tugmalar matn ustiga tushmaydi.
test("T-220: to'lovlar qatori 360px da ixcham, tugmalar matn ustiga chiqmaydi", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  await createStudent(request, { fullName: `Abdujamolov Anvarbek ${stamp}` });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  for (const id of ids) await apiPost(request, `/admin/students/${id}/accept`, admin, {});
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Mobil ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });
  await page.setViewportSize({ width: 360, height: 800 });
  await loginAdmin(page, request, "payments");
  await page.getByLabel("Oʻquvchini qidirish").fill(stamp);
  const row = page.getByTestId("pay-student");
  await expect(row).toHaveCount(1);

  const name = await row.getByRole("link").first().boundingBox();
  const debt = await row.getByText(/Toʻlov qilinmagan/).boundingBox();
  const cash = await row.getByRole("button", { name: /naqd toʻlov/ }).boundingBox();
  if (!name || !debt || !cash) throw new Error("qator elementlari topilmadi");
  expect(name.height).toBeLessThan(30); // ism bitta qatorda
  expect(debt.y).toBeGreaterThanOrEqual(name.y + name.height - 1); // holat ism ostida
  expect(name.x + name.width).toBeLessThanOrEqual(cash.x); // tugma matn ustiga chiqmaydi
  await page.screenshot({ path: "e2e/.results/admin-payments-mobile.png", fullPage: true });
});
