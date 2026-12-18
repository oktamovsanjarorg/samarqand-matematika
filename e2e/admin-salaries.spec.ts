import { expect, test, type APIRequestContext } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";

const API = "http://127.0.0.1:4300/api";
const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

async function makeAssistant(request: APIRequestContext, admin: Record<string, string>, name: string) {
  await createStudent(request, { fullName: name });
  const res = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(name)}`, {
    headers: admin,
  });
  const [row] = (await res.json()) as { id: string }[];
  await apiPost(request, "/admin/staff", admin, { userId: row?.id, permissions: ["GROUPS"] });
  return row?.id ?? "";
}

test("t1218: ustoz shogirdga belgilangan oylik yozadi, oy uchun chiqaradi, tarix va tushumda koʻrinadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const name = `Oylikchi Shogird${letters()}`;
  const id = await makeAssistant(request, admin, name);

  await loginAdmin(page, request, "settings?bolim=oylik");
  await page.getByTestId("salary").filter({ hasText: name }).getByRole("link").click();
  await expect(page.getByRole("tab", { name: "Oylik", selected: true })).toBeVisible();
  await page.getByLabel("Oyiga, soʻm").fill("1500000");
  await page.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.getByLabel("Summa, soʻm")).toHaveValue("1500000");
  await page.getByLabel("Izoh").fill("Dekabr");
  await page.getByRole("button", { name: "Oylik chiqarildi: 1 500 000 soʻm" }).click();
  const paid = page.getByTestId("salary-paid");
  await expect(paid).toContainText("Toʻlandi");
  await expect(paid).toContainText("1 500 000 soʻm");
  await expect(page.getByTestId("salary-month").first()).toContainText("1 500 000 soʻm");
  await page.screenshot({ path: "e2e/.results/admin-salaries.png", fullPage: true });

  // Tushum kartasida xarajat va sof summa
  await page.goto("http://127.0.0.1:5191/admin/payments");
  await expect(page.getByTestId("income-net")).toContainText("Shogirdlar oyligi: −");
  await page.getByTestId("income-net").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-salaries-income.png", fullPage: true });

  // Tozalash: oylik bekor qilinadi, yordamchilikdan olinadi
  await page.goto("http://127.0.0.1:5191/admin/settings?bolim=oylik");
  await page.getByTestId("salary").filter({ hasText: name }).getByRole("link").click();
  await page.getByRole("button", { name: "Bekor qilish" }).click();
  await expect(page.getByTestId("salary-paid")).toHaveCount(0);
  await request.delete(`${API}/admin/staff/${id}`, { headers: admin });
});
