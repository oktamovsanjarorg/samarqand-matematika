import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("T-295, T-299: oʻquvchi kartasi sarlavhasi va toʻlov tabi: holat, izoh, ixcham qaytarish", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const plan = `${E2E_PREFIX}Oylik ${Date.now()}`;
  const { id: planId } = await apiPost<{ id: string }>(request, "/admin/plans", admin, {
    name: plan,
    priceUzs: 500_000,
    durationDays: 30,
  });
  const name = `Karta ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ova`;
  await createStudent(request, { fullName: name, phone: `99890${String(Date.now()).slice(-7)}` });
  const [row] = (await (
    await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(name)}`, { headers: admin })
  ).json()) as { id: string }[];
  await apiPost(request, `/admin/students/${row?.id}/accept`, admin, {});
  for (let i = 0; i < 3; i++)
    await apiPost(request, `/admin/students/${row?.id}/cash-payments`, admin, { planId });

  for (const w of [390, 1280]) {
    await page.setViewportSize({ width: w, height: 900 });
    await loginAdmin(page, request, `students/${row?.id}`);
    const card = page.getByTestId("student");
    await expect(card.getByRole("heading", { name })).toBeVisible();
    await expect(page.getByTestId("overview-tiles")).toContainText(/\d{2}\.\d{2}\.\d{4} gacha/);
    await page.screenshot({ path: `e2e/.results/t295-card-${w}.png`, fullPage: true });
    await loginAdmin(page, request, `students/${row?.id}?tab=billing`);
    const history = page.getByTestId("card-payments");
    await expect(page.getByTestId("billing-summary")).toContainText(/\d{2}\.\d{2}\.\d{4} gacha/);
    await expect(page.getByTestId("billing-summary")).toContainText("yana");
    await expect(history.getByTestId("card-payment")).toHaveCount(3);
    // Tasdiqlangan to'lovda "Sabab:" yozilmaydi (u faqat rad etilganda)
    await expect(history).not.toContainText("Sabab:");
    await expect(history.getByRole("button", { name: "Toʻlovni qaytarib olish" })).toHaveCount(3);
    await page.screenshot({ path: `e2e/.results/t295-billing-${w}.png`, fullPage: true });
  }
});
