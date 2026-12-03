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
  await expect(row).not.toContainText("ota-ona yoʻq");
  await expect(row).not.toContainText("yangi");

  // Strelka belgilar ortidan "suzib" yurmaydi: har doim qatorning o'ng chetida
  const link = await row.getByRole("link").boundingBox();
  const arrow = await row.locator("svg.lucide-chevron-right").boundingBox();
  expect(link && arrow).toBeTruthy();
  if (link && arrow) expect(link.x + link.width - (arrow.x + arrow.width)).toBeLessThan(8);
  await page.screenshot({ path: "e2e/.results/admin-students-row.png" });
});
