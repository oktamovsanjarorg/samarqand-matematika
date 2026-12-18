import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { adminHeaders, adminLinkFor, adminShell, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
type Headers = Record<string, string>;

const stampOf = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

async function idOf(request: APIRequestContext, admin: Headers, q: string) {
  const res = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(q)}`, {
    headers: admin,
  });
  const [row] = (await res.json()) as { id: string }[];
  expect(row, q).toBeTruthy();
  return row?.id ?? "";
}

/** Yordamchining JWT'si (bir martalik kirish havolasi orqali) */
async function tokenOf(request: APIRequestContext, tg: number) {
  const t = new URL(await adminLinkFor(request, tg)).hash.replace("#t=", "");
  const res = await request.post(`${API}/auth/admin-link`, { data: { token: t } });
  return { authorization: `Bearer ${((await res.json()) as { token: string }).token}` };
}

/** Tarif, guruhdagi o'quvchi va faqat naqd huquqli (statistikasi yashirin) yordamchi */
async function setup(request: APIRequestContext) {
  const admin = await adminHeaders(request);
  const stamp = stampOf();
  const plan = await apiPost<{ id: string }>(request, "/admin/plans", admin, {
    name: `${E2E_PREFIX}Yashirin ${stamp}`,
    priceUzs: 120_000,
    durationDays: 30,
  });
  const pupil = `Nodir Yashirin${stamp}`;
  await createStudent(request, { fullName: pupil });
  const pupilId = await idOf(request, admin, pupil);
  await apiPost(request, `/admin/students/${pupilId}/accept`, admin, {});
  const group = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Yashirin ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${group.id}/students`, admin, { userIds: [pupilId] });
  const helperName = `Shogird Yashirin${stamp}`;
  const { tg } = await createStudent(request, { fullName: helperName });
  const helperId = await idOf(request, admin, helperName);
  await apiPost(request, "/admin/staff", admin, { userId: helperId, permissions: ["GROUPS", "CASH"] });
  const helper = await tokenOf(request, tg);
  return { admin, stamp, plan, pupil, pupilId, groupId: group.id, helperName, helperId, tg, helper };
}
type Ctx = Awaited<ReturnType<typeof setup>>;

/** API darajasida yopiq: tushum, statistika, prognoz, cheklar, qarzdorlar, guruh to'lovlari, eslatma */
async function expectClosed(request: APIRequestContext, c: Ctx) {
  for (const path of [
    "/admin/income?month=2026-12",
    "/admin/income/forecast",
    "/admin/stats/payments",
    "/admin/payments?status=APPROVED",
    "/admin/payments/students?filter=unpaid",
    `/admin/groups/${c.groupId}/payments`,
  ]) {
    const res = await request.get(`${API}${path}`, { headers: c.helper });
    expect(res.status(), path).toBe(403);
  }
  const remind = await request.post(`${API}/admin/payments/remind`, {
    headers: c.helper,
    data: { userIds: [c.pupilId] },
  });
  expect(remind.status()).toBe(403);
}

/** Qidiruv (summasiz), tariflar va naqd to'lov ochiq; ustoz summani ko'radi */
async function acceptCash(request: APIRequestContext, c: Ctx) {
  const plans = await request.get(`${API}/admin/plans`, { headers: c.helper });
  expect(plans.status()).toBe(200);
  await apiPost(request, `/admin/students/${c.pupilId}/cash-payments`, c.helper, {
    planId: c.plan.id,
    amountUzs: 110_000,
  });
  const found = await request.get(`${API}/admin/payments/students?q=${c.stamp}`, { headers: c.helper });
  expect(found.status()).toBe(200);
  const rows = (await found.json()) as { lastPayment: unknown; paidUntil: string | null }[];
  expect(rows).toHaveLength(1);
  expect(rows[0]?.paidUntil).toBeTruthy();
  expect(rows[0]?.lastPayment).toBeNull();
  const teacher = (await (
    await request.get(`${API}/admin/payments/students?q=${c.stamp}`, { headers: c.admin })
  ).json()) as { lastPayment: { amountUzs: number } | null }[];
  expect(teacher[0]?.lastPayment?.amountUzs).toBe(110_000);
}

/** Admin panel: To'lovlar menyusi bor, lekin tablar, tushum va summalar yo'q */
async function helperPanel(browser: Browser, page: Page, request: APIRequestContext, c: Ctx) {
  const view = await browser.newPage({ viewport: page.viewportSize() ?? undefined });
  await view.goto(await adminLinkFor(request, c.tg));
  await expect(adminShell(view)).toBeVisible();
  await view.goto("http://127.0.0.1:5191/admin/payments");
  await expect(view.getByText("Oʻquvchini ismi yoki telefoni bilan qidiring")).toBeVisible();
  await expect(view.getByRole("tab", { name: /^Qarzdor/ })).toHaveCount(0);
  await view.getByLabel("Oʻquvchini qidirish").fill(c.stamp);
  const row = view.getByTestId("pay-student").filter({ hasText: c.pupil });
  await expect(row).toBeVisible();
  await expect(row).not.toContainText("soʻm");
  await expect(row.getByRole("button", { name: `${c.pupil}: naqd toʻlov` })).toBeVisible();
  await view.screenshot({ path: "e2e/.results/admin-cash-only.png", fullPage: true });
  await view.close();
}

test("t1218: toʻlov statistikasi yashirin yordamchi naqd qabul qiladi, summalar va roʻyxatlar 403", async ({
  page,
  browser,
  request,
}) => {
  const c = await setup(request);
  await expectClosed(request, c);
  await acceptCash(request, c);
  await helperPanel(browser, page, request, c);

  // Ustoz sozlamasi: "To'lov statistikasini yashirish" belgilangan holda
  await loginAdmin(page, request, "settings?bolim=yordamchi");
  const staffRow = page.getByTestId("staff").filter({ hasText: c.helperName });
  await expect(staffRow.getByTestId("staff-permissions")).toHaveText("Guruhlar, Naqd toʻlov qabul qilish");
  await staffRow.getByRole("button", { name: `${c.helperName}: huquqlar` }).click();
  await expect(staffRow.getByRole("checkbox", { name: /^Toʻlov statistikasini yashirish/ })).toBeChecked();
  await staffRow.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-cash-only-settings.png", fullPage: true });
  await request.delete(`${API}/admin/staff/${c.helperId}`, { headers: c.admin });
});
