import { expect, test } from "@playwright/test";
import { loginAdmin } from "./api";

const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
const phone9 = () => `95${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;

test("T-240: o'quvchini oddiy forma bilan bittalab qo'shish, telefon ixtiyoriy", async ({
  page,
  request,
}) => {
  const stamp = letters();
  await loginAdmin(page, request, "students");
  await page.getByRole("button", { name: "Oʻquvchi qoʻshish" }).click();
  const form = page.getByTestId("manual-add");
  await expect(form.getByLabel("Ism familiya")).toBeFocused();

  await form.getByLabel("Ism familiya").fill(`Karimov Aziz${stamp}`);
  await form.getByLabel("Telefon (ixtiyoriy)").fill(phone9());
  await form.getByLabel("Ism familiya").press("Enter");
  const added = form.getByTestId("manual-added");
  await expect(added).toContainText(`Karimov Aziz${stamp} qoʻshildi`);
  // Forma keyingisi uchun tozalanadi, telefonsiz ham qo'shiladi
  await expect(form.getByLabel("Ism familiya")).toHaveValue("");
  await form.getByLabel("Ism familiya").fill(`Ergasheva Lola${stamp}`);
  await form.getByRole("button", { name: "Qoʻshish", exact: true }).click();
  await expect(added).toContainText(`Ergasheva Lola${stamp} qoʻshildi`);
  await page.screenshot({ path: "e2e/.results/admin-student-add.png", fullPage: true });

  // Bitta so'zli ism: xato ko'rinadi, hech narsa qo'shilmaydi
  await form.getByLabel("Ism familiya").fill("Bittaism");
  await form.getByRole("button", { name: "Qoʻshish", exact: true }).click();
  await expect(form.locator(".text-danger")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(form).toHaveCount(0);
  await page.getByPlaceholder("Ism, username yoki telefon").fill(stamp);
  await expect(page.getByTestId("student")).toHaveCount(2);
});
