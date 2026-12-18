import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
const human = (d: string) => d.split("-").reverse().slice(0, 2).join(".");

/** Guruh, ikki o'quvchi va bugungi "Kelmadi" belgilari */
async function setup(request: APIRequestContext) {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const names = [`Ommaviy Bir${stamp}`, `Ommaviy Ikki${stamp}`] as const;
  const ids: string[] = [];
  for (const fullName of names) {
    await createStudent(request, { fullName });
    const found = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(fullName)}`, {
      headers: admin,
    });
    ids.push(((await found.json()) as { id: string }[])[0]?.id ?? "");
  }
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Ommaviy ${stamp}`,
    schedule: null,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });
  const date = today();
  await request.put(`${API}/admin/groups/${g.id}/attendance`, {
    headers: admin,
    data: { date, marks: ids.map((userId) => ({ userId, status: "ABSENT" })) },
  });
  const server = async () => {
    const r = await request.get(`${API}/admin/groups/${g.id}/attendance?date=${date}`, { headers: admin });
    const { rows } = (await r.json()) as { rows: { userId: string; status: string | null }[] };
    return ids.map((id) => rows.find((x) => x.userId === id)?.status);
  };
  return { g, names, date, server };
}

async function open(page: Page, request: APIRequestContext) {
  await page.setViewportSize({ width: 390, height: 844 });
  const f = await setup(request);
  await loginAdmin(page, request, `stats?bolim=davomat&group=${f.g.id}`);
  const report = page.getByLabel("Oylik davomat");
  const cell = (i: 0 | 1, state: string) =>
    report.getByRole("button", { name: `${f.names[i]}, ${human(f.date)}: ${state}` });
  return { ...f, report, cell, bar: page.getByTestId("month-save-bar") };
}

test("Oylik jadval: bir nechta katak qoralamada, bitta 'Saqlash' bilan yoziladi; xatoda qoladi", async ({
  page,
  request,
}) => {
  const { report, cell, bar, server } = await open(page, request);
  // Katak(lar) o'zgaradi: serverga hech narsa ketmaydi
  await cell(0, "Kelmadi").click();
  await cell(1, "Kelmadi").click();
  await cell(1, "Kechikdi").click();
  await expect(cell(0, "Kechikdi")).toHaveAttribute("data-changed", "true");
  await expect(cell(1, "Keldi")).toHaveAttribute("data-changed", "true");
  await expect(bar).toContainText("2 ta oʻzgarish");
  await expect(bar).toBeInViewport();
  expect(await server()).toEqual(["ABSENT", "ABSENT"]);
  await page.screenshot({ path: "e2e/.results/admin-attendance-batch-draft.png" });

  // Xato bo'lsa o'zgarishlar qoladi
  await page.route("**/attendance/batch", (r) =>
    r.fulfill({ status: 500, json: { message: "Server xatosi" } }),
  );
  await bar.getByRole("button", { name: /Saqlash/ }).click();
  await expect(report.getByRole("alert")).toContainText("Saqlanmadi");
  await expect(bar).toContainText("2 ta oʻzgarish");
  await page.unroute("**/attendance/batch");

  // Saqlash: bitta so'rov, toast, panel yo'qoladi, qayta yuklashda saqlangan
  const reqs: string[] = [];
  page.on("request", (r) => r.url().includes("/attendance") && r.method() === "PUT" && reqs.push(r.url()));
  await bar.getByRole("button", { name: /Saqlash/ }).click();
  await expect(page.getByTestId("month-saved")).toContainText("Saqlandi");
  await expect(bar).toHaveCount(0);
  expect(reqs).toHaveLength(1);
  expect(await server()).toEqual(["LATE", "PRESENT"]);
  await page.reload();
  await expect(cell(0, "Kechikdi")).toBeVisible();
  await expect(cell(1, "Keldi")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-attendance-batch-saved.png" });
});

test("Oylik jadval: Bekor qilish; saqlanmagan o'zgarish bilan chiqishda tasdiq", async ({
  page,
  request,
}) => {
  const { cell, bar, server } = await open(page, request);
  await cell(0, "Kelmadi").click();
  await expect(bar).toContainText("1 ta oʻzgarish");
  await bar.getByRole("button", { name: "Bekor qilish" }).click();
  await expect(bar).toHaveCount(0);
  await expect(cell(0, "Kelmadi")).toBeVisible();

  // Chiqishda tasdiq: Qolish → qoladi; Tashlab ketish → ketadi, o'zgarish yozilmaydi
  await cell(0, "Kelmadi").click();
  const dialog = page.getByTestId("leave-dialog");
  const nav = page.getByRole("navigation", { name: "Pastki menyu" }).getByRole("link").first();
  await nav.click();
  await expect(dialog).toContainText("Saqlanmagan oʻzgarishlar bor. Saqlaysizmi?");
  await page.screenshot({ path: "e2e/.results/admin-attendance-batch-leave.png" });
  await dialog.getByRole("button", { name: "Qolish" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(bar).toContainText("1 ta oʻzgarish");
  await nav.click();
  await dialog.getByRole("button", { name: "Tashlab ketish" }).click();
  await expect(page.getByLabel("Oylik davomat")).toHaveCount(0);
  expect(await server()).toEqual(["ABSENT", "ABSENT"]);
});

test("Oylik jadval: tasdiqda 'Saqlash' yozib, so'ng o'tadi", async ({ page, request }) => {
  const { cell, server } = await open(page, request);
  await cell(1, "Kelmadi").click();
  await page.getByRole("navigation", { name: "Pastki menyu" }).getByRole("link").first().click();
  await page
    .getByTestId("leave-dialog")
    .getByRole("button", { name: /Saqlash/ })
    .click();
  await expect(page.getByLabel("Oylik davomat")).toHaveCount(0);
  expect(await server()).toEqual(["ABSENT", "LATE"]);
});
