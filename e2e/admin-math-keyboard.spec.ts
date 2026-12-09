import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-331: savol muharririda formula klaviaturasi kursor joyiga LaTeX yozadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const course = await apiPost<{ id: string }>(request, "/admin/courses", admin, {
    title: `${E2E_PREFIX}Klaviatura ${Date.now()}`,
  });
  const topic = await apiPost<{ id: string }>(request, `/admin/courses/${course.id}/topics`, admin, {
    title: "Kasrlar",
  });
  await loginAdmin(page, request, `content/topics/${topic.id}/questions/new`);

  await page.getByRole("button", { name: "Formula klaviaturasi" }).click();
  const kb = page.getByRole("group", { name: "Formula klaviaturasi" });
  await expect(kb.getByTestId("math-target")).toHaveText("Avval formula yoziladigan maydonni bosing");
  await expect(kb.getByRole("button", { name: "Kasr", exact: true })).toBeDisabled();

  // Matn maydoni: formula $...$ ga o'raladi, kursor suratga tushadi
  const text = page.getByLabel("Savol matni");
  await text.fill("Hisoblang: ");
  await kb.getByRole("button", { name: "Kasr", exact: true }).click();
  await expect(kb.getByTestId("math-target")).toHaveText("Yoziladi: Savol matni");
  await page.keyboard.type("1");
  await expect(text).toHaveValue("Hisoblang: $\\frac{1}{}$");
  await expect(page.getByTestId("preview").first().locator(".katex")).toBeVisible();

  // Boshqa guruh: formula ichida qayta o'ralmaydi
  await text.press("End");
  await text.press("ArrowLeft");
  await kb.getByRole("button", { name: "Geometriya va toʻplam", exact: true }).click();
  await kb.getByRole("button", { name: "Pi", exact: true }).click();
  await expect(text).toHaveValue("Hisoblang: $\\frac{1}{}\\pi $");

  // Javob maydoni: xom ifoda, $ qo'shilmaydi
  await page.getByLabel("Savol turi").selectOption("NUMERIC");
  const answer = page.getByLabel("Toʻgʻri javob");
  await answer.click();
  await kb.getByRole("button", { name: "Asosiy", exact: true }).click();
  await kb.getByRole("button", { name: "Kvadrat ildiz", exact: true }).click();
  await page.keyboard.type("2");
  await expect(answer).toHaveValue("\\sqrt{2}");
  await page.screenshot({ path: "e2e/.results/admin-math-keyboard.png", fullPage: true });

  await kb.getByRole("button", { name: "Klaviaturani yopish", exact: true }).click();
  await expect(kb).toHaveCount(0);
});
