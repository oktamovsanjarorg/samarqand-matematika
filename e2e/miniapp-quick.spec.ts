import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, grantFree } from "./api";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";

/** 1-3 variantli (kalit a, b, c), 4-son (3/4); bitta sahifa, javoblar darhol ko'rinadi */
async function seedQuick(request: APIRequestContext, durationMin: number | null = 20) {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Tez test ${Date.now()}`;
  const { id } = await apiPost<{ id: string }>(request, "/admin/quick-tests", admin, {
    title,
    questionCount: 4,
    durationMin,
    showAnswers: "NOW",
    sections: [
      { title: "Test", from: 1, to: 3, type: "choice", options: 4, points: 1 },
      { title: "Hisob", from: 4, to: 4, type: "numeric", options: 4, points: 2 },
    ],
  });
  const key = [
    { t: "choice", v: ["a"] },
    { t: "choice", v: ["b"] },
    { t: "choice", v: ["c"] },
    { t: "numeric", v: "3/4" },
  ];
  expect(
    (await request.put(`${API}/admin/quick-tests/${id}/key`, { headers: admin, data: { key } })).ok(),
  ).toBe(true);
  const page = await request.post(`${API}/admin/quick-tests/${id}/pages`, {
    headers: { ...admin, "content-type": "image/png" },
    data: readFileSync("e2e/fixtures/quick-page1.png"),
  });
  expect(page.ok()).toBe(true);
  return { admin, id, title };
}

test("T-338, T-339, BR-QT01: o'quvchi fayl va javob varaqasini bitta ekranda ko'radi, natijani ko'radi", async ({
  page,
  request,
}) => {
  const { admin, id, title } = await seedQuick(request);
  const s = await createStudent(request, { fullName: "Tez Oquvchi", phone: "998901113301" });
  await grantFree(request, admin, "Tez Oquvchi");
  expect((await request.post(`${API}/admin/quick-tests/${id}/publish`, { headers: admin })).ok()).toBe(true);

  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, "/practice");
  // R-09: Mashqda ochiq testlar bitta ro'yxatda
  const row = page.getByTestId("quick-home").getByTestId("quick-row").filter({ hasText: title });
  await expect(row).toContainText("4 ta savol · 20 daqiqa");
  await row.click();
  await expect(page.getByText("Bir marta topshiriladi")).toBeVisible();
  await page.getByRole("button", { name: "Boshlash" }).click();

  // Savollar: fayl sahifasi, vaqt server bo'yicha
  await expect(page.getByRole("img", { name: "1-sahifa" })).toBeVisible();
  await expect(page.getByTestId("countdown")).toContainText(/Qolgan vaqt: 1\d:\d\d/);
  await page.screenshot({ path: "e2e/.results/miniapp-quick-file.png" });

  // T-356: sahifa to'liq ekranda kattalashadi; "orqaga" faqat rasmni yopadi, testdan chiqarmaydi
  await page.getByRole("button", { name: "1-sahifani kattalashtirish" }).click();
  const viewer = page.getByRole("dialog", { name: "1-sahifa" });
  await viewer.getByRole("button", { name: "Kattalashtirish" }).click();
  await expect(viewer.getByTestId("zoom-percent")).toHaveText("150%");
  await page.screenshot({ path: "e2e/.results/miniapp-image-viewer.png" });
  await viewer.getByRole("button", { name: "Yopish" }).click();
  await expect(viewer).toHaveCount(0);
  await expect(page.getByTestId("countdown")).toBeVisible();

  // R-09: fayl va javob varaqasi bitta ekranda
  await page.getByRole("radio", { name: "1-savol: A" }).click();
  await page.getByRole("radio", { name: "2-savol: D" }).click();
  await expect(page.getByTestId("filled")).toHaveText("2/4");
  await page.getByLabel("4-savol javobi").fill("0,75");
  await expect(page.getByTestId("save-state")).toHaveText("Saqlandi");
  await expect(page.getByRole("navigation", { name: "Pastki menyu" })).toBeHidden();
  await page.screenshot({ path: "e2e/.results/miniapp-quick-sheet.png" });

  // Qayta ochilsa javoblar joyida (serverda saqlangan)
  await page.reload();
  await expect(page.getByLabel("4-savol javobi")).toHaveValue("0,75");

  // Tasdiq oynasi: bo'sh savol raqami, bosilsa o'sha savolga qaytadi
  await page.getByRole("button", { name: "Topshirish, 1 ta savol boʻsh" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Javob berilmagan savollar: 1 ta.");
  await page.screenshot({ path: "e2e/.results/miniapp-quick-submit.png" });
  await dialog.getByRole("button", { name: "3-savolga qaytish" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Topshirish, 1 ta savol boʻsh" }).click();
  await dialog.getByRole("button", { name: "Topshirish", exact: true }).click();

  // Natija: 1-to'g'ri, 2-xato, 3-bo'sh, 4-to'g'ri (2 ball)
  await expect(page.getByTestId("quick-score")).toContainText("3/5");
  await expect(page.getByTestId("quick-score")).toContainText("2 toʻgʻri · 1 xato · 1 boʻsh");
  await expect(page.getByTestId("review-row").first()).toContainText("Toʻgʻrisi: B");
  await page.screenshot({ path: "e2e/.results/miniapp-quick-result.png", fullPage: true });
});

test("BR-QT02: telefon soati noto'g'ri bo'lsa ham vaqt serverdan olinadi, tugagach o'zi topshiriladi", async ({
  page,
  request,
}) => {
  const { admin, id } = await seedQuick(request);
  const s = await createStudent(request, { fullName: "Vaqt Oquvchi", phone: "998901113309" });
  await grantFree(request, admin, "Vaqt Oquvchi");
  expect((await request.post(`${API}/admin/quick-tests/${id}/publish`, { headers: admin })).ok()).toBe(true);

  // Telefon soati bir soat oldinda
  await page.clock.install({ time: Date.now() + 3_600_000 });
  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, `/quick/${id}`);
  await page.getByRole("button", { name: "Boshlash" }).click();
  await expect(page.getByTestId("countdown")).toContainText(/Qolgan vaqt: (19|20):\d\d/);
  await page.getByRole("radio", { name: "1-savol: A" }).click();
  await expect(page.getByTestId("save-state")).toHaveText("Saqlandi");

  await page.clock.fastForward("21:00");
  await expect(page.getByTestId("quick-score")).toContainText("1/5");
});

test("BR-QT02, T-415: ustoz vaqtni uzaytirsa ilova ochiq turgan o'quvchida test o'zi topshirilib ketmaydi", async ({
  page,
  request,
}) => {
  const { admin, id } = await seedQuick(request);
  const s = await createStudent(request, { fullName: "Uzaytirilgan Oquvchi", phone: "998901113310" });
  await grantFree(request, admin, "Uzaytirilgan Oquvchi");
  expect((await request.post(`${API}/admin/quick-tests/${id}/publish`, { headers: admin })).ok()).toBe(true);

  await page.clock.install({ time: Date.now() });
  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, `/quick/${id}`);
  await page.getByRole("button", { name: "Boshlash" }).click();
  await page.getByRole("radio", { name: "1-savol: A" }).click();
  await expect(page.getByTestId("save-state")).toHaveText("Saqlandi");

  const t = await (await request.get(`${API}/admin/quick-tests/${id}`, { headers: admin })).json();
  const { title, questionCount, sections, showAnswers } = t;
  const data = { title, questionCount, sections, showAnswers, durationMin: 60 };
  expect((await request.put(`${API}/admin/quick-tests/${id}`, { headers: admin, data })).ok()).toBe(true);

  // Eski 20 daqiqa tugadi: ilova serverdagi yangi muddatni oladi, javob joyida
  await page.clock.fastForward("21:00");
  await expect(page.getByTestId("countdown")).toContainText(/Qolgan vaqt: (59|1:00):\d\d/);
  await expect(page.getByRole("radio", { name: "1-savol: A" })).toBeChecked();
  await page.getByRole("radio", { name: "2-savol: B" }).click();
  await expect(page.getByTestId("save-state")).toHaveText("Saqlandi");
  await page.screenshot({ path: "e2e/.results/miniapp-quick-extended.png" });
});
