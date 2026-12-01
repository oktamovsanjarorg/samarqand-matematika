import { expect, test } from "@playwright/test";
import { adminHeaders, adminNav, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("BR-B09, T-214: ustoz naqd toʻlovni kartada qayd etadi, roʻyxatda chek oʻrnida «Naqd»", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const plan = `${E2E_PREFIX}Naqd ${Date.now()}`;
  const { id: planId } = await apiPost<{ id: string }>(request, "/admin/plans", admin, {
    name: plan,
    priceUzs: 200_000,
    durationDays: 30,
  });
  await createStudent(request, { fullName: "Naqd Tolovchi", phone: "998901112277" });
  const [row] = (await (
    await request.get(`${API}/admin/students?filter=all&q=Naqd%20Tolovchi`, { headers: admin })
  ).json()) as { id: string }[];

  await loginAdmin(page, request, `students/${row?.id}?tab=billing`);
  const form = page.getByRole("region", { name: "Naqd toʻlov" });
  await form.getByLabel("Tarif").selectOption(planId);
  const amount = form.getByLabel("Olingan summa, soʻm");
  await expect(amount).toHaveValue("200000");
  await amount.fill("180000");
  await form.getByLabel("Izoh").fill("Oyisi berdi");
  await expect(form.getByTestId("cash-extends-to")).toContainText(/Obuna \d{2}\.\d{2}\.\d{4} gacha/);
  await page.screenshot({ path: "e2e/.results/admin-cash-form.png", fullPage: true });
  await form.getByRole("button", { name: "180 000 soʻm naqd olindi" }).click();
  await expect(form).toContainText("Qayd etildi, obuna ochildi");
  // Ikkinchi marta bosib bo'lmaydi: yangi to'lov faqat "yana" tugmasi bilan
  await expect(form.getByRole("button", { name: /naqd olindi/ })).toHaveCount(0);
  const history = page.getByTestId("card-payments");
  await expect(history).toContainText(`${plan} · 180 000 soʻm`);
  await expect(history).toContainText("Naqd");
  await expect(history).toContainText("Tasdiqlangan");
  await page.screenshot({ path: "e2e/.results/admin-cash-card.png", fullPage: true });

  // To'lovlar → Tasdiqlangan: chek o'rnida "Naqd" va kim qayd etgani
  await adminNav(page, "Toʻlovlar");
  await page.getByRole("tab", { name: "Tasdiqlangan" }).click();
  const item = page.getByTestId("payment").filter({ hasText: "Naqd Tolovchi" });
  await expect(item).toContainText("Qayd etdi:");
  await expect(item.getByRole("img", { name: "Toʻlov cheki" })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-cash-list.png", fullPage: true });
});
