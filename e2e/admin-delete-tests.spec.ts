import { expect, test } from "@playwright/test";
import { createStudent, grantFree, loginAdmin } from "./api";
import { seedMock } from "./mock-seed";
import { seedWeekly } from "./weekly-seed";

const API = "http://127.0.0.1:4300/api";

test.describe("Admin: test va mockni o'chirish", () => {
  test("T-206: hali hech kim boshlamagan haftalik test tasdiq bilan o'chiriladi", async ({
    page,
    request,
  }) => {
    const w = await seedWeekly(request);
    await loginAdmin(page, request, `weekly/${w.id}`);
    await page.getByRole("button", { name: "Testni oʻchirish" }).click();
    const confirm = page.getByTestId("delete-test");
    await expect(confirm).toContainText("Buni qaytarib boʻlmaydi");
    await page.screenshot({ path: "e2e/.results/admin-weekly-delete.png", fullPage: true });
    await confirm.getByRole("button", { name: "Ha, oʻchirish" }).click();
    await expect(page).toHaveURL(/\/weekly$/);
    expect((await request.get(`${API}/admin/weekly/${w.id}`, { headers: w.admin })).status()).toBe(404);
  });

  test("T-206, BR-W09: boshlangan haftalik test o'chirilmaydi, sababi ko'rinadi", async ({
    page,
    request,
  }) => {
    const w = await seedWeekly(request);
    try {
      const name = `Boshlagan Oquvchi${Date.now().toString(36).replace(/\d/g, "x")}`;
      const s = await createStudent(request, { fullName: name, phone: "998901112264" });
      await grantFree(request, w.admin, name);
      await request.post(`${API}/weekly/${w.id}/attempts`, { headers: s.headers });
      await loginAdmin(page, request, `weekly/${w.id}`);
      await page.getByRole("button", { name: "Testni oʻchirish" }).click();
      const confirm = page.getByTestId("delete-test");
      await confirm.getByRole("button", { name: "Ha, oʻchirish" }).click();
      await expect(confirm).toContainText("Testni ishlaganlar bor");
      await expect(page).toHaveURL(new RegExp(`/weekly/${w.id}$`));
    } finally {
      // Ochiq test boshqa testlarga (ota-ona ekrani) xalaqit bermasin
      await w.close();
    }
  });

  test("T-206: mock tasdiq bilan o'chiriladi", async ({ page, request }) => {
    const m = await seedMock(request);
    await loginAdmin(page, request, `mocks/${m.id}`);
    await page.getByRole("button", { name: "Mockni oʻchirish" }).click();
    await page.getByTestId("delete-test").getByRole("button", { name: "Ha, oʻchirish" }).click();
    await expect(page).toHaveURL(/\/mocks$/);
    expect((await request.get(`${API}/admin/mocks/${m.id}`, { headers: m.admin })).status()).toBe(404);
  });
});
