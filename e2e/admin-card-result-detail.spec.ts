import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, grantFree, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";
import { notebookPng, seedWeekly, solveWeekly } from "./weekly-seed";

/** Haftalik tarix o'quvchi qo'shilganidan keyin yopilgan testlarni ko'rsatadi: biroz kutib, yaqinda yopamiz */
async function closeAfterJoin(close: (agoMs: number) => Promise<import("@playwright/test").APIResponse>) {
  await new Promise((r) => setTimeout(r, 1500));
  return close(500);
}

const API = "http://127.0.0.1:4300/api";

async function studentId(request: import("@playwright/test").APIRequestContext, name: string) {
  const admin = await adminHeaders(request);
  const [row] = (await (
    await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(name)}`, { headers: admin })
  ).json()) as { id: string }[];
  return row?.id ?? "";
}

for (const size of [
  { name: "390", width: 390, height: 844 },
  { name: "1440", width: 1440, height: 900 },
]) {
  test(`T-1218: o'quvchi kartasida offline va haftalik natija bosilsa batafsil ochiladi (${size.name}px)`, async ({
    page,
    request,
    browser,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    const name = `Natija Ochiladi ${size.width > 500 ? "Keng" : "Tor"}`;
    const phone = `99897${String(Date.now()).slice(-7)}`;
    const stu = await createStudent(request, { fullName: name, phone });
    const { admin, id: weeklyId, close } = await seedWeekly(request);
    await grantFree(request, admin, name);
    await solveWeekly(request, stu, { testId: weeklyId, png: await notebookPng(browser) });
    expect((await closeAfterJoin(close)).ok()).toBe(true);

    const t = await apiPost<{ id: string }>(request, "/admin/offline-tests", admin, {
      title: `${E2E_PREFIX}Karta ${size.name} ${Date.now()}`,
      date: "2026-12-04",
      csv: `Ism;Telefon;Q1;Q2;Q3\n${name};+${phone};1;0;1\nBoshqa Bola;;1;1;1\n`,
      sections: [],
    });
    await request.post(`${API}/admin/offline-tests/${t.id}/publish`, { headers: admin });

    const id = await studentId(request, name);
    await loginAdmin(page, request, `students/${id}?tab=results`);

    // Offline: qator bosiladi, har savol va bo'limlar ko'rinadi
    await page
      .getByTestId("card-offline")
      .getByRole("button", { name: /batafsil natija/ })
      .click();
    const off = page.getByTestId("offline-sheet");
    await expect(off.getByTestId("offline-card")).toBeVisible();
    await expect(off.getByTestId("offline-counts")).toContainText("2 toʻgʻri · 1 xato · 0 boʻsh");
    await page.screenshot({ path: `e2e/.results/admin-card-offline-${size.name}.png`, fullPage: true });
    await page.keyboard.press("Escape");
    await expect(off).toHaveCount(0);

    // Haftalik: javob, to'g'ri javob, ✔/✖, ball va yuklangan yechim rasmi
    await page
      .getByTestId("card-weekly")
      .getByRole("button", { name: /batafsil natija/ })
      .click();
    const wk = page.getByTestId("weekly-sheet");
    const items = wk.getByTestId("weekly-item");
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText("✔");
    await expect(items.first()).toContainText("1 ball");
    await expect(items.nth(1)).toContainText("✖");
    await expect(items.nth(1)).toContainText("Toʻgʻri javob");
    await expect(wk.getByRole("img", { name: "Yechim rasmi 1" })).toBeVisible();
    await page.screenshot({ path: `e2e/.results/admin-card-weekly-${size.name}.png`, fullPage: true });
    await wk.getByRole("button", { name: "Yechim rasmi 1: kattalashtirish" }).click();
    await expect(page.getByRole("dialog", { name: "Yechim rasmi 1" })).toBeVisible();
  });
}

test("T-1218: karta natijalari Excel'ga batafsil (har savol) yuklanadi", async ({
  page,
  request,
  browser,
}) => {
  const name = "Natija Eksport";
  const stu = await createStudent(request, { fullName: name, phone: "998901112288" });
  const { admin, id: weeklyId, close } = await seedWeekly(request);
  await grantFree(request, admin, name);
  await solveWeekly(request, stu, { testId: weeklyId, png: await notebookPng(browser), full: true });
  expect((await closeAfterJoin(close)).ok()).toBe(true);
  const id = await studentId(request, name);
  await loginAdmin(page, request, `students/${id}?tab=results`);
  // T-421: bitta test ma'lumoti kelmasa chala fayl berilmaydi, sababi aytiladi
  let downloads = 0;
  page.on("download", () => downloads++);
  await page.route(`**/api/admin/weekly/*/students/${id}`, (r) => r.abort());
  await page.getByRole("button", { name: "Excelʼga yuklab olish" }).click();
  await expect(page.getByText("Internetga ulanib boʻlmadi")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/t421-export-error.png" });
  expect(downloads).toBe(0);
  await page.unroute(`**/api/admin/weekly/*/students/${id}`);
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Excelʼga yuklab olish" }).click(),
  ]);
  const bytes = Buffer.concat(await (await file.createReadStream()).toArray());
  expect(bytes.length).toBeGreaterThan(1500);
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
});
