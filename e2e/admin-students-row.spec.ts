import { expect, test } from "@playwright/test";
import { createStudent, loginAdmin } from "./api";

test("O'quvchilar ro'yxati: strelka qator o'ng chetida, ortiqcha belgilar yo'q", async ({
  page,
  request,
}) => {
  const name = `Qator ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ov`;
  await createStudent(request, { fullName: name, phone: "998901110077" });
  await loginAdmin(page, request, "students");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
  const row = page.getByTestId("student").filter({ hasText: name });
  await expect(row).toHaveCount(1);
  await expect(row).not.toContainText("yangi");
  // T-279: holat teglari: telefon bor, ota-ona yo'q
  const tags = row.getByTestId("student-tags");
  await expect(tags.getByText("telefon")).toHaveAttribute("data-step", "ok");
  await expect(tags.getByText("ota-ona")).toHaveAttribute("data-step", "no");

  // Strelka belgilar ortidan "suzib" yurmaydi: har doim qatorning o'ng chetida
  const link = await row.getByRole("link").boundingBox();
  const arrow = await row.locator("svg.lucide-chevron-right").boundingBox();
  expect(link && arrow).toBeTruthy();
  if (link && arrow) expect(link.x + link.width - (arrow.x + arrow.width)).toBeLessThan(8);
  await page.screenshot({ path: "e2e/.results/admin-students-row.png" });
});

test('BR-S08, T-279: teglar yonidagi "O\'chirish" avval so\'raydi, "Bekor qilish" hech narsa qilmaydi', async ({
  page,
  request,
}) => {
  const name = `Ochir ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ov`;
  await createStudent(request, { fullName: name, phone: "998901110078" });
  await loginAdmin(page, request, "students");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
  const row = page.getByTestId("student").filter({ hasText: name });
  await row.getByRole("button", { name: "Oʻchirish" }).click();
  const ask = row.getByTestId("delete-student");
  await expect(ask).toContainText(`«${name}» oʻchirilsinmi?`);
  await page.screenshot({ path: "e2e/.results/admin-students-row-delete.png" });
  await ask.getByRole("button", { name: "Bekor qilish" }).click();
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: "Oʻchirish" }).click();
  await row.getByRole("button", { name: "Ha, oʻchiraman" }).click();
  await expect(row).toHaveCount(0);
});
