import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("T-253, BR-G02: qisman belgilangan guruh soni bilan; boshqa xodim o'zgartirgan belgi ustidan yozilmaydi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const names = [`Birinchi Toqnash${stamp}`, `Ikkinchi Toqnash${stamp}`] as const;
  for (const fullName of names) await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=Toqnash${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string; fullName: string }[]).map((s) => s.id);
  const name = `${E2E_PREFIX}Toqnash ${stamp}`;
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  await loginAdmin(page, request, `attendance?group=${g.id}`);
  const sheet = page.getByTestId("attendance");
  const radio = (n: string, s: string) =>
    sheet.getByRole("radiogroup", { name: n, exact: true }).getByRole("radio", { name: s });
  await expect(radio(names[0], "Keldi")).toBeVisible();

  // Boshqa xodim shu paytda birinchi o'quvchini "kelmadi" deb belgiladi
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
  const first = (
    (await (await request.get(`${API}/admin/groups/${g.id}`, { headers: admin })).json()) as {
      students: { id: string; name: string }[];
    }
  ).students.find((s) => s.name === names[0]);
  const other = await request.put(`${API}/admin/groups/${g.id}/attendance`, {
    headers: admin,
    data: { date, marks: [{ userId: first?.id, status: "ABSENT" }] },
  });
  expect(other.ok()).toBe(true);

  // Bu xodim eski varaqda "keldi" qo'yib saqlaydi: ustidan yozilmaydi, varaq yangilanadi
  await radio(names[0], "Keldi").click();
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet).toContainText("Bu kunni boshqa xodim oʻzgartirdi");
  await expect(radio(names[0], "Kelmadi")).toHaveAttribute("aria-checked", "true");
  await page.screenshot({ path: "e2e/.results/admin-attendance-conflict.png", fullPage: true });

  // Qisman belgilangan guruh: chipda "1/2", ✓ yo'q
  const chip = page.getByRole("group", { name: "Guruh" }).getByRole("button", { name });
  await page.reload();
  await expect(chip).toContainText("1/2");
  await expect(chip).toHaveAccessibleName(/qisman belgilangan/);
});
