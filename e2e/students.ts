import type { Locator, Page } from "@playwright/test";

/** R-08: o'quvchilar ro'yxatidagi to'lov holati, guruh, saralash va yuklab olish "Filtr va saralash" oynasida */
export async function studentFilters(page: Page, use: (sheet: Locator) => Promise<unknown>) {
  await page.getByRole("button", { name: "Filtr va saralash" }).click();
  const sheet = page.getByTestId("student-filters");
  await use(sheet);
  await sheet.getByRole("button", { name: "Roʻyxatni koʻrsatish" }).click();
}
