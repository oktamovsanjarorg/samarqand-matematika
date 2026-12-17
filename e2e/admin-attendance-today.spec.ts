import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const MARKED = /bugun belgilangan/;

test("T-217: Davomat bugun belgilanmagan guruhdan ochiladi, belgilangan guruhda ✓; bosh sahifadan havola", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const groups: { id: string; name: string }[] = [];
  for (const label of ["Belgilangan", "Belgilanmagan"]) {
    const fullName = `${label} Bugun${stamp}`;
    await createStudent(request, { fullName });
    const found = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(fullName)}`, {
      headers: admin,
    });
    const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
    const name = `${E2E_PREFIX}${label} ${stamp}`;
    const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name });
    await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });
    groups.push({ id: g.id, name });
  }
  const [done, todo] = groups as [{ id: string; name: string }, { id: string; name: string }];
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
  const ids = (
    (await (await request.get(`${API}/admin/groups/${done.id}`, { headers: admin })).json()) as {
      students: { id: string }[];
    }
  ).students.map((s) => s.id);
  const put = await request.put(`${API}/admin/groups/${done.id}/attendance`, {
    headers: admin,
    data: { date, marks: ids.map((userId) => ({ userId, status: "PRESENT" })) },
  });
  expect(put.ok()).toBe(true);

  // R-06: Bugun sahifasi, "Bugungi darslar" blokidan hamma guruhlar davomatiga
  await loginAdmin(page, request, "");
  await page.getByTestId("lessons-today").getByRole("link", { name: "Hamma guruhlar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Davomat" })).toBeVisible();

  // Standart tanlov: bugun belgilanmagan guruh; tanlov manzilga yoziladi
  const picker = page.getByRole("group", { name: "Guruh" });
  await expect(page).toHaveURL(/group=/);
  await expect(picker.getByRole("button", { pressed: true })).not.toHaveAccessibleName(MARKED);
  await expect(picker.getByRole("button", { name: done.name })).toHaveAccessibleName(MARKED);
  await expect(picker.getByRole("button", { name: todo.name })).not.toHaveAccessibleName(MARKED);
  // Ko'p guruhda ham sahifa yon tomonga kengaymaydi (chipdagi yashirin matn qatordan chiqmaydi)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // Belgilanmagan guruhni belgilaymiz: ✓ chiqadi, sahifa boshqa guruhga sakramaydi
  await picker.getByRole("button", { name: todo.name }).click();
  const sheet = page.getByTestId("attendance");
  await expect(sheet.getByRole("heading", { name: todo.name })).toBeVisible();
  await sheet.getByRole("button", { name: "Qolganlar keldi" }).click();
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet).toContainText("Saqlandi");
  await expect(picker.getByRole("button", { name: todo.name })).toHaveAccessibleName(MARKED);
  await expect(page).toHaveURL(new RegExp(`group=${todo.id}`));
  await expect(sheet.getByRole("heading", { name: todo.name })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-attendance-today.png", fullPage: true });
});
