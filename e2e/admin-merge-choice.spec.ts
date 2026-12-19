import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const tag = () =>
  Array.from({ length: 6 }, () => "abdefgilmnoprstuvz"[Math.floor(Math.random() * 18)]).join("");

test("BR-S10, T-276: yangi o'quvchi kartasida o'xshash yozuv; ustoz \"Ha, shu\" ni bosib birlashtiradi", async ({
  page,
  request,
}) => {
  const t = tag();
  const admin = await adminHeaders(request);
  const groupName = `${E2E_PREFIX}Birlashuv ${t}`;
  const group = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: groupName });
  // Ustoz oldin qo'lda kiritgan (Telegram'siz); o'quvchi botdan boshqa raqam bilan keladi
  await apiPost(request, "/admin/students/bulk", admin, {
    text: `Hamidov Sanjar ${t}, 77${String(Date.now()).slice(-7)}`,
    groupId: group.id,
  });
  await createStudent(request, {
    groupless: true,
    fullName: `Sanjar Xamidov ${t}`,
    phone: `99893${String(Date.now()).slice(-7)}`,
  });

  await loginAdmin(page, request, "students?filter=new");
  const card = page.getByTestId("newcomer").filter({ hasText: `Sanjar Xamidov ${t}` });
  const box = card.getByTestId("merge-candidates");
  await expect(box).toContainText("Shu oʻquvchimi?");
  await expect(box).toContainText(`Hamidov Sanjar ${t}`);
  await expect(box).toContainText(groupName);
  await expect(card).toContainText("Boshqa odam boʻlsa, guruhini tanlang");
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-merge-choice.png" });
  await box.getByRole("button", { name: `Ha, Hamidov Sanjar ${t}` }).click();

  const note = page.getByRole("status").filter({ hasText: "birlashtirildi" });
  await expect(note).toContainText(`Sanjar Xamidov ${t} roʻyxatdagi «Hamidov Sanjar ${t}» (${groupName})`);
  await expect(card).toHaveCount(0);

  // Ro'yxatda bitta o'quvchi: ustoz yozgan ism bilan
  await page.getByTestId("back-link").click();
  await page.getByPlaceholder("Ism, username yoki telefon").fill(t);
  await expect(page.getByTestId("student")).toHaveCount(1);
  await expect(page.getByTestId("student")).toContainText(`Hamidov Sanjar ${t}`);
});

test("BR-S10, T-276: guruh tugmasi bosilsa o'xshash yozuv bo'lsa ham birlashmaydi", async ({
  page,
  request,
}) => {
  const t = tag();
  const admin = await adminHeaders(request);
  const groupName = `${E2E_PREFIX}Alohida ${t}`;
  const group = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: groupName });
  await apiPost(request, "/admin/students/bulk", admin, {
    text: `Qodirov Bobur ${t}, 77${String(Date.now()).slice(-7)}`,
    groupId: group.id,
  });
  await createStudent(request, {
    groupless: true,
    fullName: `Bobur Qodirov ${t}`,
    phone: `99894${String(Date.now()).slice(-7)}`,
  });

  await loginAdmin(page, request, "students?filter=new");
  const card = page.getByTestId("newcomer").filter({ hasText: `Bobur Qodirov ${t}` });
  await expect(card.getByTestId("merge-candidates")).toBeVisible();
  await card.getByRole("group", { name: /guruh/ }).getByRole("button", { name: groupName }).click();
  await expect(card).toHaveCount(0);
  await page.getByTestId("back-link").click();
  await page.getByPlaceholder("Ism, username yoki telefon").fill(t);
  await expect(page.getByTestId("student")).toHaveCount(2);
});
