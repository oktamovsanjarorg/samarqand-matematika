import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("BR-B12, T-398: ustoz bepul va chegirma belgilaydi; bepul qarzdor emas, chegirmali summa toʻgʻri", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  await apiPost(request, "/admin/plans", admin, {
    name: `${E2E_PREFIX}Chegirma ${stamp}`,
    priceUzs: 150_000,
    durationDays: 30,
  });
  const names = [`Anvar Bepul${stamp}`, `Bobur Chegirma${stamp}`];
  for (const fullName of names) await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const rows = (await found.json()) as { id: string; fullName: string }[];
  const idOf = (n: string) => rows.find((r) => r.fullName === n)?.id ?? "";
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Chegirma ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: rows.map((r) => r.id) });
  await request.put(`${API}/admin/groups/${g.id}/price`, { headers: admin, data: { priceUzs: 400_000 } });

  // Anvar: bepul
  await loginAdmin(page, request, `students/${idOf(names[0] ?? "")}?tab=billing`);
  const block = page.getByTestId("student-pricing");
  await block.getByRole("tab", { name: "Bepul" }).click();
  await block.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.getByTestId("billing-summary")).toContainText("Bepul");

  // Bobur: 25% chegirma, oylik narxi 300 000
  await loginAdmin(page, request, `students/${idOf(names[1] ?? "")}?tab=billing`);
  await block.getByRole("tab", { name: "Chegirma" }).click();
  await block.getByLabel("Chegirma, %").fill("25");
  await block.getByRole("button", { name: "Saqlash" }).click();
  await expect(block.getByTestId("student-price")).toContainText("300 000 soʻm");
  await expect(page.getByText("chegirma −25%")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-student-pricing.png", fullPage: true });

  // Guruh: faqat Bobur to'lamagan, Anvarda "Bepul"; naqd summa chegirmali
  await loginAdmin(page, request, `groups/${g.id}?bolim=oquvchilar`);
  const members = page.getByTestId("members");
  await expect(members.getByRole("heading", { name: /Oʻquvchilar/ })).toContainText("toʻlamagan: 1");
  await expect(members.getByRole("listitem").filter({ hasText: names[0] })).toContainText("Bepul");
  const bobur = members.getByRole("listitem").filter({ hasText: names[1] });
  await bobur.getByRole("button", { name: `${names[1]}: naqd toʻlov` }).click();
  await expect(bobur.getByTestId("member-cash").getByLabel("Olingan summa, soʻm")).toHaveValue("300000");
  await page.keyboard.press("Escape");
  await page.screenshot({ path: "e2e/.results/admin-group-pricing.png", fullPage: true });

  // To'lovlar → To'lamagan: bepul o'quvchi yo'q, chegirmali bor
  const unpaid = await request.get(`${API}/admin/payments/students?filter=unpaid&q=${stamp}`, {
    headers: admin,
  });
  const debtors = ((await unpaid.json()) as { name: string }[]).map((r) => r.name);
  expect(debtors).toEqual([names[1]]);
});
