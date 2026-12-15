import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const thisMonthDay = () => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
  return `${today.slice(0, 8)}01` < today ? `${today.slice(0, 8)}01` : null;
};

test("50-band: oylik jadvalda kun bosilsa o'sha kun tuzatish uchun ochiladi; «Bugun»/«Kecha»", async ({
  page,
  request,
}) => {
  const day = thisMonthDay();
  test.skip(!day, "oyning 1-kuni: o'tgan kun shu oyda yo'q");
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const fullName = `Tuzatish Bola${stamp}`;
  await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(fullName)}`, {
    headers: admin,
  });
  const [id] = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Tuz ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: [id] });
  const put = await request.put(`${API}/admin/groups/${g.id}/attendance`, {
    headers: admin,
    data: { date: day, marks: [{ userId: id, status: "ABSENT" }] },
  });
  expect(put.ok()).toBe(true);

  await loginAdmin(page, request, `groups/${g.id}`);
  const month = page.getByLabel("Oylik davomat");
  await month.getByRole("link", { name: String(day).slice(8) }).click();
  await expect(page).toHaveURL(new RegExp(`/attendance\\?group=${g.id}&sana=${day}`));
  const sheet = page.getByTestId("attendance");
  await expect(sheet.getByRole("status").first()).toContainText("davomati tuzatilmoqda");
  const status = sheet.getByRole("radiogroup", { name: fullName, exact: true });
  await expect(status.getByRole("radio", { name: "Kelmadi" })).toHaveAttribute("aria-checked", "true");
  await page.screenshot({ path: "e2e/.results/admin-attendance-edit.png", fullPage: true });
  await sheet.getByRole("button", { name: "Bugun" }).click();
  await expect(sheet.getByRole("button", { name: "Bugun" })).toHaveAttribute("aria-pressed", "true");
  await expect(sheet.getByText("davomati tuzatilmoqda")).toHaveCount(0);
});
