import { expect, test, type APIRequestContext } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { studentFilters } from "./students";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

/** Guruh va unda bitta qabul qilingan o'quvchi */
async function groupWithStudent(request: APIRequestContext, admin: Record<string, string>, tag: string) {
  const fullName = `Kop${tag} Oquvchi`;
  await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=Kop${tag}`, { headers: admin });
  const [s] = (await found.json()) as { id: string }[];
  await apiPost(request, `/admin/students/${s?.id}/accept`, admin, {});
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Kop ${tag}`,
    schedule: null,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: [s?.id] });
  return { id: g.id, name: `${E2E_PREFIX}Kop ${tag}`, fullName };
}

test("t1218: o'quvchilar filtri: bir nechta guruh birga, 'Hamma guruh' tozalaydi, API ro'yxat qabul qiladi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = letters();
  const [a, b, c] = [
    await groupWithStudent(request, admin, `${stamp}a`),
    await groupWithStudent(request, admin, `${stamp}b`),
    await groupWithStudent(request, admin, `${stamp}c`),
  ];

  // API: ?group=a,b (va ?groupIds=) ro'yxat qabul qiladi
  const names = async (qs: string) =>
    (
      (await (await request.get(`${API}/admin/students?filter=all&${qs}`, { headers: admin })).json()) as {
        fullName: string;
      }[]
    ).map((r) => r.fullName);
  const both = await names(`group=${a.id},${b.id}`);
  expect(both).toEqual(expect.arrayContaining([a.fullName, b.fullName]));
  expect(both).not.toContain(c.fullName);
  expect(await names(`groupIds=${a.id},${c.id}`)).toEqual(expect.arrayContaining([a.fullName, c.fullName]));

  await page.setViewportSize({ width: 390, height: 844 });
  await loginAdmin(page, request, "students");
  await studentFilters(page, async (sheet) => {
    const chips = sheet.getByRole("group", { name: "Guruhlar" });
    await chips.getByRole("button", { name: a.name }).click();
    await chips.getByRole("button", { name: b.name }).click();
    await expect(chips.getByRole("button", { name: a.name })).toHaveAttribute("aria-pressed", "true");
    await expect(chips.getByRole("button", { name: b.name })).toHaveAttribute("aria-pressed", "true");
    await expect(chips.getByRole("button", { name: "Hamma guruh" })).toHaveAttribute("aria-pressed", "false");
    await expect(sheet.getByText("Tanlangan: 2 ta")).toBeVisible();
    await page.screenshot({ path: "e2e/.results/admin-multi-filter-sheet.png" });
  });
  await expect(page).toHaveURL(new RegExp(`group=${a.id}%2C${b.id}|group=${a.id},${b.id}`));
  await page.getByPlaceholder("Ism, username yoki telefon").fill(`Kop${stamp}`);
  const rows = page.getByTestId("student");
  await expect(rows.filter({ hasText: a.fullName })).toHaveCount(1);
  await expect(rows.filter({ hasText: b.fullName })).toHaveCount(1);
  await expect(rows.filter({ hasText: c.fullName })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-multi-filter-list.png" });

  // Tanlangan guruhlardan birini yuqoridagi chipdan olib tashlash
  await page.getByRole("button", { name: `Filtrni olib tashlash: ${a.name}` }).click();
  await expect(rows.filter({ hasText: a.fullName })).toHaveCount(0);
  await expect(rows.filter({ hasText: b.fullName })).toHaveCount(1);

  // "Hamma guruh" = tanlovni tozalash
  await studentFilters(page, async (sheet) => {
    await sheet.getByRole("button", { name: b.name }).click();
    await sheet.getByRole("button", { name: c.name }).click();
    await sheet.getByRole("button", { name: "Hamma guruh" }).click();
    await expect(sheet.getByText(/Tanlangan:/)).toHaveCount(0);
  });
  await expect(page).not.toHaveURL(/group=/);
  await expect(rows.filter({ hasText: c.fullName })).toHaveCount(1);
});

test("t1218: e'lon bir nechta guruhga: qabul qiluvchilar soni yig'indi", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  const stamp = letters();
  const [a, b] = [
    await groupWithStudent(request, admin, `${stamp}d`),
    await groupWithStudent(request, admin, `${stamp}e`),
  ];
  const count = async (groupIds: string[]) =>
    (
      await apiPost<{ recipients: number }>(request, "/admin/broadcast", admin, {
        text: ".",
        audience: "students",
        groupId: groupIds[0] ?? null,
        groupIds,
        dryRun: true,
      })
    ).recipients;
  expect(await count([a.id])).toBe(1);
  expect(await count([a.id, b.id])).toBe(2);

  await page.setViewportSize({ width: 390, height: 844 });
  await loginAdmin(page, request, `broadcast?group=${a.id}`);
  const chips = page.getByRole("group", { name: "Guruh" });
  await expect(chips.getByRole("button", { name: a.name })).toHaveAttribute("aria-pressed", "true");
  await chips.getByRole("button", { name: b.name }).click();
  await expect(page.getByText("Tanlangan: 2 ta")).toBeVisible();
  await page.getByLabel("Eʼlon matni").fill(`Salom ${stamp}`);
  await expect(page.getByRole("button", { name: "2 kishiga yuborish" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-multi-filter-broadcast.png", fullPage: true });
});
