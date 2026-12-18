import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const day = (ago: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date(Date.now() - ago * 864e5));

test("Oʻquvchi kartasi → Davomat: uchburchak oʻrniga sana + belgi + soʻz chiplari", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const fullName = `Chip Davomat ${[...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("")}`;
  await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(fullName)}`, {
    headers: admin,
  });
  const [{ id: userId }] = (await found.json()) as { id: string }[];
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Chip ${Date.now()}`,
    schedule: null,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: [userId] });
  const plan = [
    [6, "PRESENT"],
    [5, "ABSENT"],
    [3, "LATE"],
    [2, "PRESENT"],
    [0, "LATE"],
  ] as const;
  for (const [ago, status] of plan) {
    const put = await request.put(`${API}/admin/groups/${g.id}/attendance`, {
      headers: admin,
      data: { date: day(ago), marks: [{ userId, status }] },
    });
    expect(put.ok()).toBe(true);
  }
  await loginAdmin(page, request, `students/${userId}`);
  await page.getByRole("tab", { name: "Davomat" }).click();
  const school = page.getByTestId("card-school");
  const chips = school.getByTestId("attendance-chips");
  await expect(chips.locator("li")).toHaveCount(5);
  await expect(chips.locator("li").first()).toContainText("keldi");
  await expect(chips.locator("li").last()).toContainText("kechikdi");
  for (const [name, width] of [
    ["desktop", 1280],
    ["mobil", 390],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await school.screenshot({ path: `e2e/.results/admin-student-chips-${name}.png` });
    const over = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(over).toBe(false);
  }
});
