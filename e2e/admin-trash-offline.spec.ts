import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";
import { downloadText } from "./download";
import { E2E_PREFIX } from "./telegram";

test("T-260, BR-C06: o'chirilgan offline test axlat qutisidan natijalari bilan tiklanadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Axlat offline ${Date.now()}`;
  const t = await apiPost<{ id: string }>(request, "/admin/offline-tests", admin, {
    title,
    date: "2026-12-01",
    csv: "Ism;Q1;Q2\nBirinchi Qator;1;0\nIkkinchi Qator;1;1\n",
    sections: [],
  });

  await loginAdmin(page, request, `offline/${t.id}`);
  await page.getByRole("button", { name: "Testni oʻchirish" }).click();
  await expect(page.getByTestId("delete-offline")).toContainText(
    "30 kun ichida «Axlat qutisi»dan tiklash mumkin",
  );
  await page.getByRole("button", { name: "Ha, oʻchirish" }).click();
  await expect(page).toHaveURL(/\/admin\/offline$/);
  await expect(page.getByText(title)).toBeHidden();

  await page.goto("http://127.0.0.1:5191/admin/trash");
  const row = page.getByTestId("trash-row").filter({ hasText: title });
  await expect(row).toContainText("Offline test");
  await expect(row).toContainText("30 kundan keyin butunlay oʻchadi");
  await expect(row.getByRole("button", { name: "Butunlay oʻchirish" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-trash-offline.png", fullPage: true });
  await row.getByRole("button", { name: "Tiklash" }).click();
  await expect(row).toBeHidden();

  await page.goto(`http://127.0.0.1:5191/admin/offline/${t.id}`);
  await expect(page.getByText("Birinchi Qator")).toBeVisible();
});

test("T-265, T-286: offline test natijalari Excel'ga va PDF: ball, daraja, fan bo'limi va har savol", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Excel offline ${Date.now()}`;
  const t = await apiPost<{ id: string }>(request, "/admin/offline-tests", admin, {
    title,
    date: "2026-12-02",
    csv: "Ism;Q1;Q2;Q3\nBirinchi Qator;1;1;0\nIkkinchi Qator;1;;0\n",
    sections: [{ title: "Algebra", questions: [1, 2] }],
  });
  await loginAdmin(page, request, `offline/${t.id}`);
  const xlsx = await downloadText(page, page.getByRole("button", { name: "Excelʼga yuklab olish" }));
  expect(xlsx.name).toMatch(/Excel offline \d+ 2026-12-02\.xlsx$/);
  expect(xlsx.text).toContain(
    "Oʻrin;Ism (fayldan);Oʻquvchi;Telefon;Toʻgʻri;Xato;Boʻsh;Foiz;Ball (75 dan);Daraja",
  );
  expect(xlsx.text).toContain("Algebra: ball;Algebra: toʻgʻri;1;2;3");
  // CSV ko'rinishida kasr vergul bilan, "+" oldida formula himoyasi (')
  expect(xlsx.text).toMatch(/1;Birinchi Qator;;;2;1;0;66,7;[\d,]+;[^;]*;[\d,]+;2\/2;'\+;'\+;−/);
  expect(xlsx.text).toMatch(/2;Ikkinchi Qator;;;1;1;1;33,3;[\d,]+;[^;]*;[\d,]+;1\/2;'\+;;−/);
  // T-286: tepada hisobot sarlavhasi: nom, sana, umumiy ko'rsatkichlar
  expect(xlsx.text.split("\n")[0]).toContain(title);
  expect(xlsx.text).toContain("02.12.2026 · 3 ta savol · 2 ta qatnashchi");
  expect(xlsx.text).toMatch(/Oʻrtacha: [\d,]+ ball \(75 dan, Rasch\) · 1,5 ta toʻgʻri · 50%/);

  // T-286: PDF: chop etish sahifasi menyusiz, jadval bilan
  await expect(page.getByRole("link", { name: "PDF" })).toHaveAttribute(
    "href",
    `/admin/offline/${t.id}/print`,
  );
  await page.goto(`http://127.0.0.1:5191/admin/offline/${t.id}/print`);
  const table = page.getByTestId("print-table");
  await expect(table).toContainText("Birinchi Qator");
  await expect(table).toContainText("Algebra");
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByRole("button", { name: "Chop etish / PDF" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-offline-print.png", fullPage: true });
  // T-369: panel tungi bo'lsa ham qog'oz yorug': oq fon, to'q matn
  await page.evaluate(() => localStorage.setItem("admin.scheme", "dark"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "dark");
  await expect(page.getByRole("main")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(table.locator("td").first()).toHaveCSS("color", "rgb(17, 24, 39)");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Chop etish / PDF" })).toBeHidden();
});
