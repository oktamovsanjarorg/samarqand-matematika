import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";

const API = "http://127.0.0.1:4300/api";
const digits = () => String(Date.now()).slice(-7);

test("T-280: ustoz kartada o'quvchi va ota-ona telefonini qo'shadi va tahrirlaydi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const name = `Telefonsiz ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ov`;
  const { id } = await apiPost<{ id: string }>(request, "/admin/students", admin, { fullName: name });
  // R-08: telefonlar "Oila" bo'limidagi "Ism va telefon" oynasida (eski ?tab=settings ham ishlaydi)
  await loginAdmin(page, request, `students/${id}?tab=settings`);

  const settings = page.getByTestId("student-settings");
  await expect(settings).toContainText("Telefon yoʻq");
  await settings.getByRole("button", { name: /^Ism va telefon/ }).click();
  const card = page.getByTestId("student-sheet");
  await card.getByRole("button", { name: "Telefonlarni tahrirlash" }).click();
  const form = card.getByTestId("phones-edit");
  const parent = `91${digits()}`;
  await form.getByLabel("Ota-ona telefoni", { exact: true }).fill(parent);
  await page.screenshot({ path: "e2e/.results/admin-phones-edit.png" });
  await form.getByRole("button", { name: "Saqlash" }).click();
  await expect(form).toHaveCount(0);
  await expect(card).toContainText(`+998${parent}`);
  await expect(card).toContainText("ota-ona (botga kirmagan)");

  // O'quvchining o'z raqami qo'shiladi, ota-ona raqami joyida qoladi
  const own = `93${digits()}`;
  await card.getByRole("button", { name: "Telefonlarni tahrirlash" }).click();
  await form.getByLabel("Oʻquvchi telefoni").fill(own);
  await form.getByRole("button", { name: "Saqlash" }).click();
  await expect(card.getByRole("link", { name: `+998${own}` })).toBeVisible();
  const r = await request.get(`${API}/admin/students/${id}`, { headers: admin });
  expect(
    ((await r.json()) as { student: { notedParentPhones: string[] } }).student.notedParentPhones,
  ).toEqual([`+998${parent}`]);
  await page.screenshot({ path: "e2e/.results/admin-phones-card.png" });
});
