import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";

const API = "http://127.0.0.1:4300/api";

// T-220 (Sanjar skrinshoti, 2026-12-15): telefonda to'lovlar qatori so'zma-so'z sinmaydi,
// «To'lov qilinmagan» belgisi telefon/ism ustiga tushmaydi.
test("T-220: to'lovlar qatori 360px da ixcham, belgi matn ustiga chiqmaydi", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  await createStudent(request, { fullName: `Abdujamolov Anvarbek ${stamp}` });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  for (const s of (await found.json()) as { id: string }[])
    await apiPost(request, `/admin/students/${s.id}/accept`, admin, {});
  await page.setViewportSize({ width: 360, height: 800 });
  await loginAdmin(page, request, "payments");
  await page.getByLabel("Oʻquvchini qidirish").fill(stamp);
  const row = page.getByTestId("pay-student");
  await expect(row).toHaveCount(1);

  const name = await row.getByRole("link").first().boundingBox();
  const badge = await row.getByText("Toʻlov qilinmagan").boundingBox();
  const info = await row.locator("div").first().boundingBox();
  if (!name || !badge || !info) throw new Error("qator elementlari topilmadi");
  expect(name.height).toBeLessThan(30); // ism bitta qatorda
  expect(badge.y).toBeGreaterThanOrEqual(info.y + info.height - 1); // belgi matn ostida
  await page.screenshot({ path: "e2e/.results/admin-payments-mobile.png", fullPage: true });
});
