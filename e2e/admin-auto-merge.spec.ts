import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const tag = () =>
  Array.from({ length: 6 }, () => "abdefgilmnoprstuvz"[Math.floor(Math.random() * 18)]).join("");

test("BR-S10, T-251: yangi o'quvchi guruhga qo'shilsa ro'yxatdagi o'xshash yozuv bilan o'zi birlashadi", async ({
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
    fullName: `Sanjar Xamidov ${t}`,
    phone: `99893${String(Date.now()).slice(-7)}`,
  });

  await loginAdmin(page, request, "students?filter=new");
  const card = page.getByTestId("newcomer").filter({ hasText: `Sanjar Xamidov ${t}` });
  await card.getByRole("combobox").selectOption({ label: groupName });

  const note = page.getByRole("status").filter({ hasText: "birlashtirildi" });
  await expect(note).toContainText(`Hamidov Sanjar ${t} (${groupName})`);
  await expect(card).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-auto-merge.png" });

  // Ro'yxatda bitta o'quvchi: ustoz yozgan ism bilan
  await page.getByPlaceholder("Ism, username yoki telefon").fill(t);
  await expect(page.getByTestId("student")).toHaveCount(1);
  await expect(page.getByTestId("student")).toContainText(`Hamidov Sanjar ${t}`);
});
