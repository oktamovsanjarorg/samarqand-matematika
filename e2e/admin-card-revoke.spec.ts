import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("BR-B08, T-281: ustoz o'quvchi kartasida tasdiqlangan to'lovni qaytarib oladi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const plan = `${E2E_PREFIX}Qaytar ${Date.now()}`;
  const { id: planId } = await apiPost<{ id: string }>(request, "/admin/plans", admin, {
    name: plan,
    priceUzs: 150_000,
    durationDays: 30,
  });
  const name = `Qaytar ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ov`;
  await createStudent(request, { fullName: name, phone: `99890${String(Date.now()).slice(-7)}` });
  const [row] = (await (
    await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(name)}`, { headers: admin })
  ).json()) as { id: string }[];
  await apiPost(request, `/admin/students/${row?.id}/accept`, admin, {});
  await apiPost(request, `/admin/students/${row?.id}/cash-payments`, admin, { planId });

  await loginAdmin(page, request, `students/${row?.id}?tab=billing`);
  const history = page.getByTestId("card-payments");
  await expect(history).toContainText("Tasdiqlangan");
  await history.getByRole("button", { name: "Toʻlovni qaytarib olish" }).click();
  const form = history.getByTestId("revoke-payment");
  await expect(form).toContainText("150 000 soʻm tushumdan chiqadi");
  await form.getByPlaceholder("Sabab (oʻquvchiga yuboriladi)").fill("Xato qayd etilgan");
  await page.screenshot({ path: "e2e/.results/admin-card-revoke.png" });
  await form.getByRole("button", { name: "Ha, qaytarib olish" }).click();
  await expect(history).toContainText("Sabab: Xato qayd etilgan");
  await expect(history.getByRole("button", { name: "Toʻlovni qaytarib olish" })).toHaveCount(0);
});
