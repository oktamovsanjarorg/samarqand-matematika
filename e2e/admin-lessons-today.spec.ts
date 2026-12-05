import { PrismaClient } from "@samarqand/db";
import { expect, test } from "@playwright/test";
import { createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-270: bosh sahifada bugungi darslar va davomat holati; bosilsa shu guruh davomati ochiladi", async ({
  page,
  request,
}) => {
  const t = Math.random().toString(36).slice(2, 7).replace(/\d/g, "x");
  const s = await createStudent(request, { fullName: `Darsli ${t}ov` });
  const prisma = new PrismaClient();
  const g = await prisma.group.create({
    data: { name: `${E2E_PREFIX}Har kunlik ${t}`, schedule: "Har kuni 06:30" },
  });
  try {
    await prisma.user.update({
      where: { telegramId: BigInt(s.tg) },
      data: { student: { update: { groupId: g.id } } },
    });
  } finally {
    await prisma.$disconnect();
  }
  await loginAdmin(page, request);
  const row = page.getByTestId("lesson-today").filter({ hasText: g.name });
  await expect(row).toContainText("06:30");
  await expect(row).toContainText("davomat 0/1");
  await page.getByRole("region", { name: "Bugungi darslar" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-lessons-today.png" });
  await row.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/attendance\\?group=${g.id}`));
});
