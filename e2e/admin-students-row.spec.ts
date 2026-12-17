import { expect, test } from "@playwright/test";
import { createStudent, loginAdmin } from "./api";

test("R-08: ro'yxatda faqat muammo belgilanadi, o'chirish qatorda yo'q (kartaning ichida)", async ({
  page,
  request,
}) => {
  const name = `Qator ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ov`;
  await createStudent(request, { fullName: name, phone: "998901110077" });
  await loginAdmin(page, request, "students");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
  const row = page.getByTestId("student").filter({ hasText: name });
  await expect(row).toHaveCount(1);
  // Yangi kirgan: bitta belgi (qabul qilinmagan), boshqa teglar va tugmalar yo'q
  await expect(row).toContainText("qabul qilinmagan");
  await expect(row).toContainText("guruhsiz · +998901110077");
  await expect(row.getByRole("button")).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-students-row.png", fullPage: true });
});
