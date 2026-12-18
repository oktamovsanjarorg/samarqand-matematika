import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, internal, loginAdmin, requestParentLink } from "./api";
import { studentFilters } from "./students";
import { newTgId } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

test("T-298: «Hammasi»da /start bosgan va ota-ona ham koʻrinadi; «Toʻlagan» filtri", async ({
  page,
  request,
}) => {
  const tag = letters();
  // Faqat botda /start bosgan: Mini App ochilmagan
  const starter = `Startchi${tag}`;
  await request.post(`${API}/internal/user-seen`, {
    headers: internal(),
    data: { from: { id: newTgId(), first_name: starter } },
  });
  // Ota-ona: farzandi bilan ulanish so'rovi
  const child = `Farzand Bola${tag}`;
  const s = await createStudent(request, { fullName: child });
  const parentPhone = `99893${String(Date.now()).slice(-7)}`;
  await requestParentLink(request, s.tg, parentPhone);

  await loginAdmin(page, request, "students");
  const search = page.getByPlaceholder("Ism, username yoki telefon");
  await search.fill(starter);
  const row = page.getByTestId("student").filter({ hasText: starter });
  await expect(row).toBeVisible();
  await expect(row).toContainText("qabul qilinmagan");

  await search.fill(parentPhone.slice(-7));
  const parent = page.locator('[data-role="parent"]');
  await expect(parent).toContainText("ota-ona");
  await expect(parent).toContainText(`Farzandi: ${child}`);
  const kinds = page.getByRole("tablist", { name: "Kimlar koʻrinadi" });
  await expect(kinds.getByRole("tab", { name: /^Ota-onalar/ })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-students-all.png", fullPage: true });

  await studentFilters(page, (f) => f.getByRole("button", { name: "Toʻlagan" }).click());
  await expect(page.locator('[data-role="parent"]')).toHaveCount(0);
});

test("T-387: «Bot foydalanuvchilar»: bir bosishda faqat ota-onalar yoki faqat oʻquvchilar; URL'da saqlanadi", async ({
  page,
  request,
}) => {
  const tag = letters();
  const child = `Farzand Ikki${tag}`;
  const s = await createStudent(request, { fullName: child });
  const parentPhone = `99894${String(Date.now()).slice(-7)}`;
  await requestParentLink(request, s.tg, parentPhone);
  // BR-S12: «Oʻquvchilar»da faqat qabul qilingan yoki guruhdagi hisob turadi
  const admin = await adminHeaders(request);
  const found = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(child)}`, {
    headers: admin,
  });
  const [kid] = (await found.json()) as { id: string }[];
  await apiPost(request, `/admin/students/${kid?.id}/accept`, admin, {});

  await loginAdmin(page, request, "students");
  await expect(page.getByRole("heading", { level: 1, name: "Bot foydalanuvchilar" })).toBeVisible();
  const who = page.getByRole("tablist", { name: "Kimlar koʻrinadi" });
  const parents = page.locator('[data-role="parent"]');
  // Ota-ona qatori ham data-testid="student" va "Farzandi: …" matnini oladi: faqat o'quvchi qatorlari
  const studentRow = page
    .locator('[data-testid="student"]:not([data-role="parent"])')
    .filter({ hasText: child });

  await who.getByRole("tab", { name: /^Ota-onalar/ }).click();
  await expect(page).toHaveURL(/who=parents/);
  await expect(parents.first()).toBeVisible();
  await expect(studentRow).toHaveCount(0);
  // Qidiruv bilan birga ishlaydi; sahifa qayta ochilsa ham tanlov qoladi
  await page.getByPlaceholder("Ism, username yoki telefon").fill(parentPhone.slice(-7));
  await expect(parents).toHaveCount(1);
  await page.reload();
  await expect(who.getByRole("tab", { name: /^Ota-onalar/ })).toHaveAttribute("aria-selected", "true");
  await page.screenshot({ path: "e2e/.results/admin-students-parents.png", fullPage: true });

  await who.getByRole("tab", { name: /^Oʻquvchilar/ }).click();
  await expect(page).toHaveURL(/who=students/);
  await page.getByPlaceholder("Ism, username yoki telefon").fill(child);
  await expect(studentRow).toBeVisible();
  await expect(parents).toHaveCount(0);

  // To'lov tabi ham URL'da
  await studentFilters(page, (f) => f.getByRole("button", { name: "Toʻlamagan" }).click());
  await expect(page).toHaveURL(/filter=unpaid/);
});
