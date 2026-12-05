import { expect, test } from "@playwright/test";
import { createStudent, loginAdmin, requestParentLink } from "./api";

const unique = () => Math.random().toString(36).slice(2, 7).replace(/\d/g, "x");

test("BR-S09, T-207: ustoz tasdiqlangan ota-onani ajratadi, kartadan ham ketadi", async ({
  page,
  request,
}) => {
  const name = `Ajratish ${unique()}ov`;
  const s = await createStudent(request, { fullName: name, phone: "998935550011" });
  await requestParentLink(request, s.tg, "998977770011");
  await loginAdmin(page, request, "parents");
  const pending = page.getByTestId("parent-link").filter({ hasText: name });
  await pending.getByRole("button", { name: "Tasdiqlash" }).click();
  await expect(pending).toHaveCount(0);

  await page.getByRole("tab", { name: "Tasdiqlangan" }).click();
  const approved = page.getByTestId("parent-link").filter({ hasText: name });
  await approved.getByRole("button", { name: "Ota-onani ajratish" }).click();
  const confirm = approved.getByTestId("unlink-parent");
  await expect(confirm).toContainText("yana sizning tasdigʻingizga tushadi");
  await expect(confirm).not.toContainText("qaytarib boʻlmaydi");
  await page.screenshot({ path: "e2e/.results/admin-parent-unlink.png", fullPage: true });
  await confirm.getByRole("button", { name: "Ha, ajratish" }).click();
  await expect(approved).toHaveCount(0);

  await page.goto("http://127.0.0.1:5191/admin/students");
  await page.getByRole("tab", { name: "Hammasi" }).click();
  await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
  // T-279: ota-ona tegi kulrang (yo'q) bo'ladi
  const tag = page
    .getByTestId("student")
    .filter({ hasText: name })
    .getByTestId("student-tags")
    .getByText("ota-ona");
  await expect(tag).toHaveAttribute("data-step", "no");
});
