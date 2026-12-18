import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const day = (ago: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date(Date.now() - ago * 864e5));
const human = (d: string) => d.split("-").reverse().slice(0, 2).join(".");
const DAYS = [
  [4, "PRESENT"],
  [2, "PRESENT"],
  [0, "ABSENT"],
] as const;

/** Guruhdagi o'quvchi va uch kunlik davomat: keldi, keldi, bugun kelmadi */
async function setup(request: APIRequestContext) {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const fullName = `Karta Davomat ${stamp}`;
  await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(fullName)}`, {
    headers: admin,
  });
  const userId = ((await found.json()) as { id: string }[])[0]?.id ?? "";
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Karta ${stamp}`,
    schedule: null,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: [userId] });
  for (const [ago, status] of DAYS) {
    const put = await request.put(`${API}/admin/groups/${g.id}/attendance`, {
      headers: admin,
      data: { date: day(ago), marks: [{ userId, status }] },
    });
    expect(put.ok()).toBe(true);
  }
  const server = async () => {
    const r = await request.get(`${API}/admin/students/${userId}`, { headers: admin });
    const card = (await r.json()) as { school: { attendance: { date: string; status: string }[] } };
    return DAYS.map(([ago]) => card.school.attendance.find((a) => a.date === day(ago))?.status);
  };
  return { userId, server };
}

async function open(page: Page, request: APIRequestContext) {
  await page.setViewportSize({ width: 390, height: 844 });
  const f = await setup(request);
  await loginAdmin(page, request, `students/${f.userId}?tab=attendance`);
  const school = page.getByTestId("card-school");
  const chip = (ago: number) => school.getByRole("button", { name: new RegExp(human(day(ago))) });
  const status = (ago: number) =>
    school.getByTestId("attendance-chips").locator("li", { hasText: human(day(ago)) });
  return { ...f, school, chip, status, bar: page.getByTestId("month-save-bar") };
}

test("Oʻquvchi kartasi → Davomat: chip bosilganda holat aylanadi, 'Saqlash' bilan yoziladi", async ({
  page,
  request,
}) => {
  const { school, chip, status, bar, server } = await open(page, request);
  // O'zgartirilmagan: saqlash so'ralmaydi
  await expect(chip(0)).toBeVisible();
  await expect(bar).toHaveCount(0);

  // Bugun: kelmadi → kechikdi; 2 kun oldin: keldi → kelmadi. Serverga hech narsa ketmaydi
  await chip(0).click();
  await chip(2).click();
  await expect(status(0)).toHaveAttribute("data-status", "LATE");
  await expect(status(2)).toHaveAttribute("data-status", "ABSENT");
  await expect(chip(0)).toHaveAttribute("data-changed", "true");
  await expect(school).toContainText("30 kun: keldi 1, kelmadi 1, kechikdi 1");
  await expect(bar).toContainText("2 ta oʻzgarish");
  expect(await server()).toEqual(["PRESENT", "PRESENT", "ABSENT"]);
  await page.screenshot({ path: "e2e/.results/admin-student-attendance-edit-draft.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);

  // Aylanib o'z holiga qaytgan chip o'zgarish hisoblanmaydi: keldi → kelmadi → kechikdi → keldi
  await chip(4).click();
  await expect(bar).toContainText("3 ta oʻzgarish");
  await chip(4).click();
  await chip(4).click();
  await expect(bar).toContainText("2 ta oʻzgarish");

  // Xato bo'lsa o'zgarishlar qoladi
  await page.route("**/attendance/batch", (r) =>
    r.fulfill({ status: 500, json: { message: "Server xatosi" } }),
  );
  await bar.getByRole("button", { name: /Saqlash/ }).click();
  await expect(page.getByRole("alert")).toContainText("Saqlanmadi");
  await expect(bar).toContainText("2 ta oʻzgarish");
  await page.unroute("**/attendance/batch");

  // Saqlash: bitta so'rov, toast, panel yo'qoladi, qayta yuklashda saqlangan
  const reqs: string[] = [];
  page.on("request", (r) => r.url().includes("/attendance") && r.method() === "PUT" && reqs.push(r.url()));
  await bar.getByRole("button", { name: /Saqlash/ }).click();
  await expect(page.getByTestId("month-saved")).toContainText("Saqlandi");
  await expect(bar).toHaveCount(0);
  expect(reqs).toHaveLength(1);
  expect(await server()).toEqual(["PRESENT", "ABSENT", "LATE"]);
  await page.reload();
  await expect(status(0)).toHaveAttribute("data-status", "LATE");
  await expect(status(2)).toHaveAttribute("data-status", "ABSENT");
  await page.screenshot({ path: "e2e/.results/admin-student-attendance-edit-saved.png" });
});

test("Oʻquvchi kartasi → Davomat: Bekor qilish; saqlanmagan holda boshqa boʻlimga oʻtishda tasdiq", async ({
  page,
  request,
}) => {
  const { chip, status, bar, server } = await open(page, request);
  await chip(0).click();
  await bar.getByRole("button", { name: "Bekor qilish" }).click();
  await expect(bar).toHaveCount(0);
  await expect(status(0)).toHaveAttribute("data-status", "ABSENT");

  await chip(0).click();
  const dialog = page.getByTestId("leave-dialog");
  await page.getByRole("tab", { name: "Umumiy" }).click();
  await expect(dialog).toContainText("Saqlanmagan oʻzgarishlar bor. Saqlaysizmi?");
  await dialog.getByRole("button", { name: "Qolish" }).click();
  await expect(bar).toContainText("1 ta oʻzgarish");
  await page.getByRole("tab", { name: "Umumiy" }).click();
  await dialog.getByRole("button", { name: "Tashlab ketish" }).click();
  await expect(page.getByTestId("card-school")).toHaveCount(0);
  expect(await server()).toEqual(["PRESENT", "PRESENT", "ABSENT"]);

  // Tasdiqda "Saqlash": yozib, so'ng o'tadi
  await page.getByRole("tab", { name: "Davomat" }).click();
  await chip(0).click();
  await page.getByRole("tab", { name: "Umumiy" }).click();
  await dialog.getByRole("button", { name: /Saqlash/ }).click();
  await expect(page.getByTestId("card-school")).toHaveCount(0);
  expect(await server()).toEqual(["PRESENT", "PRESENT", "LATE"]);
});

test("Oʻquvchi kartasi → Davomat: guruhlar huquqi yoʻq xodimga chiplar bosilmaydi", async ({
  page,
  request,
}) => {
  await page.route("**/api/me", async (route) => {
    const res = await route.fetch();
    const me = (await res.json()) as Record<string, unknown>;
    await route.fulfill({ response: res, json: { ...me, role: "ASSISTANT", permissions: ["STUDENTS"] } });
  });
  const { school } = await open(page, request);
  await expect(school.getByTestId("attendance-chips").locator("li")).toHaveCount(3);
  await expect(school.getByRole("button")).toHaveCount(0);
  await expect(school).not.toContainText("Sanani bosing");
});
