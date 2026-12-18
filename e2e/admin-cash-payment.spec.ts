import { expect, test } from "@playwright/test";
import { adminHeaders, adminNav, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("BR-B09, T-214, T-215: ustoz naqd toʻlovni kartada qayd etadi, roʻyxat, tushum va ilovada koʻrinadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const plan = `${E2E_PREFIX}Naqd ${Date.now()}`;
  await apiPost(request, "/admin/plans", admin, {
    name: plan,
    priceUzs: 200_000,
    durationDays: 30,
  });
  const s = await createStudent(request, { fullName: "Naqd Tolovchi", phone: "998901112277" });
  const [row] = (await (
    await request.get(`${API}/admin/students?filter=all&q=Naqd%20Tolovchi`, { headers: admin })
  ).json()) as { id: string }[];

  await loginAdmin(page, request, `students/${row?.id}?tab=billing`);
  await page.getByRole("button", { name: "Toʻlov kiritish" }).click();
  const form = page.getByRole("dialog", { name: "Naqd toʻlov" });
  await form.getByRole("button", { name: `${plan} · 30 kun` }).click();
  const amount = form.getByLabel("Olingan summa, soʻm");
  await expect(amount).toHaveValue("200000");
  await amount.fill("180000");
  await form.getByLabel("Izoh").fill("Oyisi berdi");
  await expect(form.getByTestId("cash-extends-to")).toContainText(/Obuna \d{2}\.\d{2}\.\d{4} gacha/);
  await page.screenshot({ path: "e2e/.results/admin-cash-form.png", fullPage: true });
  await form.getByRole("button", { name: "Qabul qildim, 180 000 soʻm" }).click();
  await expect(form).toContainText("Qayd etildi, obuna ochildi");
  // Ikkinchi marta bosib bo'lmaydi: yangi to'lov faqat "yana" tugmasi bilan
  await expect(form.getByRole("button", { name: /Qabul qildim/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  const history = page.getByTestId("card-payments");
  await expect(history).toContainText("180 000 soʻm");
  await expect(history).toContainText(plan);
  await expect(history).toContainText("Naqd");
  await expect(history).toContainText("Tasdiqlangan");
  await page.screenshot({ path: "e2e/.results/admin-cash-card.png", fullPage: true });

  // To'lovlar → Tasdiqlangan: chek o'rnida "Naqd" va kim qayd etgani; tushumda naqd alohida
  await adminNav(page, "Toʻlovlar");
  await page.getByRole("tab", { name: /^Cheklar/ }).click();
  await page.getByRole("button", { name: "Tasdiqlangan" }).click();
  const item = page.getByTestId("payment").filter({ hasText: "Naqd Tolovchi" });
  await expect(item).toContainText("Qayd etdi:");
  await expect(item.getByRole("img", { name: "Toʻlov cheki" })).toHaveCount(0);
  await expect(page.getByTestId("income-cash")).toContainText("Shundan naqd:");
  await page.screenshot({ path: "e2e/.results/admin-cash-list.png", fullPage: true });

  // Mini App: obuna faol, tarixda "Naqd", naqd to'lash yo'li tariflar narxi bilan
  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, "/billing");
  await expect(page.getByTestId("active")).toContainText("Obuna faol");
  await expect(page.getByTestId("history")).toContainText("Naqd");
  await expect(page.getByTestId("cash")).toContainText(`${plan} · 30 kun`);
  await page.screenshot({ path: "e2e/.results/miniapp-cash.png", fullPage: true });
});
