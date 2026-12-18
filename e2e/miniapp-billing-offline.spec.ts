import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent } from "./api";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("onlayn to'lov o'chiq: ilovada karta va chek yo'q, API 403; yoqiqda izoh ko'rinadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  await apiPost(request, "/admin/plans", admin, {
    name: `${E2E_PREFIX}Oylik ${Date.now()}`,
    priceUzs: 150_000,
    durationDays: 30,
  });
  await request.put(`${API}/admin/billing-card`, {
    headers: admin,
    data: { number: "8600000000000000", holder: `${E2E_PREFIX}Ustoz` },
  });
  const setOptions = (online: boolean, note: string) =>
    request.put(`${API}/admin/billing-options`, { headers: admin, data: { online, note } });
  const s = await createStudent(request, { fullName: "Oflayn Oquvchi", phone: "998901112299" });
  await page.setViewportSize({ width: 390, height: 844 });

  try {
    await setOptions(true, "Chekni yuboring, izohga ismni yozing");
    await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" });
    await page.getByRole("link", { name: /Oylik toʻlov/ }).click();
    await page.getByRole("button", { name: /Karta orqali toʻlash/ }).click();
    await expect(page.getByTestId("card-note")).toContainText("izohga ismni yozing");
    await page.screenshot({ path: "e2e/.results/miniapp-billing-note-390.png", fullPage: true });

    await setOptions(false, "Chekni yuboring, izohga ismni yozing");
    await page.reload();
    await expect(page.getByTestId("online-off")).toContainText("naqd");
    await expect(page.getByRole("button", { name: /Karta orqali toʻlash/ })).toHaveCount(0);
    await expect(page.getByTestId("card")).toHaveCount(0);
    await expect(page.getByLabel("Chek rasmi")).toHaveCount(0);
    await page.screenshot({ path: "e2e/.results/miniapp-billing-offline-390.png", fullPage: true });

    const res = await request.post(`${API}/billing/payments?planId=x`, {
      headers: { ...s.headers, "content-type": "image/png" },
      data: Buffer.alloc(40),
    });
    expect(res.status()).toBe(403);
  } finally {
    await setOptions(true, "");
  }
});
