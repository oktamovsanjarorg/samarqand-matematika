import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

/** Raqamlarni harfga aylantiradi: ismda raqam bo'lmaydi (BR-S01), lekin har ishga tushishda noyob */
const letters = (n: number) =>
  String(n)
    .split("")
    .map((d) => "abcdefghij"[Number(d)])
    .join("");

test("T-321: guruhlar oʻquvchilar soni boʻyicha, guruh aʼzolari ism boʻyicha", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  const stamp = Date.now();
  const big = `${E2E_PREFIX}Katta ${stamp}`;
  const small = `${E2E_PREFIX}Kichik ${stamp}`;
  await apiPost(request, "/admin/groups", admin, { name: small, schedule: null });
  const { id } = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: big,
    schedule: null,
  });
  const tag = `Grp${letters(stamp)}`;
  for (const first of ["Zafar", "Anvar"]) {
    await createStudent(request, { fullName: `${first} ${tag}` });
    const q = encodeURIComponent(`${first} ${tag}`);
    const res = await request.get(`${API}/admin/students?filter=all&q=${q}`, { headers: admin });
    const [row] = (await res.json()) as { id: string }[];
    await apiPost(request, `/admin/groups/${id}/students`, admin, { userIds: [row?.id] });
  }

  await loginAdmin(page, request, "groups");
  await page.getByRole("searchbox", { name: "Qidirish" }).fill(String(stamp));
  const groups = page.getByTestId("group");
  await expect(groups).toHaveCount(2);
  await page.getByRole("combobox", { name: "Saralash" }).selectOption("size");
  await expect(groups.first()).toContainText(big);
  await page.getByRole("button", { name: /Teskarisiga/ }).click();
  await expect(groups.first()).toContainText(small);
  await page.screenshot({ path: "e2e/.results/admin-sort-groups.png", fullPage: true });

  await loginAdmin(page, request, `groups/${id}?bolim=oquvchilar`);
  const members = page.getByTestId("members");
  const first = members.locator("li").first();
  await expect(members.getByRole("combobox", { name: "Saralash" })).toHaveValue("name");
  await expect(first).toContainText("Anvar");
  await members.getByRole("button", { name: /Teskarisiga/ }).click();
  await expect(first).toContainText("Zafar");
  // Tartib raqami asl (alifbo) ro'yxatdagi o'rni bo'lib qoladi
  await expect(first.locator("span").first()).toHaveText("2");
  await page.screenshot({ path: "e2e/.results/admin-sort-members.png", fullPage: true });
});
