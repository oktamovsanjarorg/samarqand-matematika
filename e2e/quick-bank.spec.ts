import { expect, test } from "@playwright/test";
import { adminHeaders, adminNav, apiPost, createStudent, grantFree, loginAdmin } from "./api";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

/** Bankda bitta mavzu: KaTeX variantli savol (to'g'ri: 2-variant) va son javobli savol */
async function seedBank(request: Parameters<typeof adminHeaders>[0]) {
  const admin = await adminHeaders(request);
  const c = await apiPost<{ id: string }>(request, "/admin/courses", admin, {
    title: `${E2E_PREFIX}Bank kursi`,
  });
  const topic = `${E2E_PREFIX}Kasrlar ${Date.now()}`;
  const t = await apiPost<{ id: string }>(request, `/admin/courses/${c.id}/topics`, admin, { title: topic });
  await apiPost(request, `/admin/topics/${t.id}/questions`, admin, {
    type: "SINGLE",
    text: "Hisoblang: $\\frac{1}{2}+\\frac{1}{4}$",
    options: [
      { id: "a", text: "$\\frac{2}{6}$" },
      { id: "b", text: "$\\frac{3}{4}$" },
      { id: "c", text: "$1$" },
    ],
    answer: { optionId: "b" },
  });
  await apiPost(request, `/admin/topics/${t.id}/questions`, admin, {
    type: "NUMERIC",
    text: "$x^2=16$, $x>0$. $x$ ni toping",
    answer: { value: "4" },
  });
  return { admin, topic };
}

test("T-343, BR-QT01: ustoz bankdan test yig'adi, o'quvchi KaTeX savollarni yechadi", async ({
  page,
  request,
}) => {
  const { admin, topic } = await seedBank(request);
  const title = `${E2E_PREFIX}Bankdan test ${Date.now()}`;
  await loginAdmin(page, request);
  await adminNav(page, "Testlar");
  await page.getByRole("link", { name: "Bankdan" }).click();
  await expect(page.getByRole("tab", { name: "Savollar bankidan" })).toHaveAttribute("aria-selected", "true");
  await page.getByLabel("Test nomi").fill(title);
  await page.getByRole("button", { name: new RegExp(topic) }).click();
  await page.getByLabel("Savollar soni").fill("3");
  await page.getByRole("button", { name: "Testni yigʻish" }).click();
  await expect(page.getByRole("alert")).toHaveText("Bankda faqat 2 ta mos savol bor: sonini kamaytiring");
  await page.screenshot({ path: "e2e/.results/admin-quick-bank-form.png", fullPage: true });
  await page.getByLabel("Savollar soni").fill("2");
  await page.getByRole("button", { name: "Testni yigʻish" }).click();

  // Kalit bankdan tayyor, fayl kerak emas: savollar formulalar bilan ko'rinadi
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("Savollar bankidan: 2 ta")).toBeVisible();
  await page.getByRole("tab", { name: "Savollar" }).click();
  await expect(page.getByTestId("bank-question")).toHaveCount(2);
  await expect(page.getByTestId("bank-question").first().locator(".katex").first()).toBeVisible();
  await expect(page.getByTestId("bank-question").first()).toContainText("Javob: B");
  await page.screenshot({ path: "e2e/.results/admin-quick-bank-questions.png", fullPage: true });
  await page.getByRole("button", { name: "Nashr qilish va oʻquvchilarga yuborish" }).click();
  await expect(page.getByText(/Nashr qilingan/)).toBeVisible();
  const id = page.url().split("/").pop() ?? "";

  const s = await createStudent(request, { fullName: "Bank Oquvchi", phone: "998901113343" });
  await grantFree(request, admin, "Bank Oquvchi");
  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, `/quick/${id}`);
  await page.getByRole("button", { name: "Boshlash" }).click();
  const sheet = page.getByTestId("bank-sheet");
  await expect(sheet.locator(".katex").first()).toBeVisible();
  await page.getByRole("radio", { name: "1-savol: B" }).click();
  await page.getByLabel("2-savol javobi").fill("4");
  await expect(page.getByTestId("save-state")).toHaveText("Saqlandi");
  await expect(page.getByTestId("filled")).toHaveText("2/2");
  await page.screenshot({ path: "e2e/.results/miniapp-quick-bank.png", fullPage: true });
  await page.getByRole("button", { name: "Topshirish" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Topshirish" }).click();
  await expect(page.getByTestId("quick-score")).toContainText("2 / 2");
});
