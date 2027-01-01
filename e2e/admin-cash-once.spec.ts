import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("T-420: javob yoʻlda yoʻqolib tugma qayta bosilsa ham naqd toʻlov bitta", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  await apiPost(request, "/admin/plans", admin, {
    name: `${E2E_PREFIX}Bir marta ${Date.now()}`,
    priceUzs: 200_000,
    durationDays: 30,
  });
  const name = `Takror ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ova`;
  await createStudent(request, { fullName: name });
  const [row] = (await (
    await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(name)}`, { headers: admin })
  ).json()) as { id: string }[];
  const id = row?.id ?? "";
  await apiPost(request, `/admin/students/${id}/accept`, admin, {});

  await page.setViewportSize({ width: 390, height: 844 });
  await loginAdmin(page, request, `students/${id}?tab=billing`);
  await page
    .getByRole("button", { name: /^Toʻlov/ })
    .first()
    .click();
  // Birinchi so'rov serverga yetadi, javobi esa telefonga kelmaydi
  await page.route("**/cash-payments", async (r) => {
    await r.fetch();
    await r.abort();
  });
  const save = page.getByRole("button", { name: /Qabul qildim/ });
  await save.click();
  await expect(page.getByText("Internetga ulanib boʻlmadi")).toBeVisible();
  await page.unroute("**/cash-payments");
  await save.click();
  await expect(page.getByText("Qayd etildi, obuna ochildi.")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/t420-cash-once.png" });
  const card = await (await request.get(`${API}/admin/students/${id}`, { headers: admin })).json();
  expect(card.payments).toHaveLength(1);
});
