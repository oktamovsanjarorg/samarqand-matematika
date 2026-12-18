import { expect, test } from "@playwright/test";
import { PrismaClient } from "@samarqand/db";
import { createStudent, requestParentLink } from "./api";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

/** Farzandni guruhga qo'shadi, ota-onani tasdiqlaydi, 3 kun davomat; farzand (StudentProfile) id */
async function seed(tg: number): Promise<string> {
  const prisma = new PrismaClient();
  try {
    const g = await prisma.group.create({ data: { name: `${E2E_PREFIX}Panel ${Date.now()}` } });
    const u = await prisma.user.update({
      where: { telegramId: BigInt(tg) },
      data: { student: { update: { groupId: g.id } } },
      select: { id: true, student: { select: { id: true } } },
    });
    const childId = u.student?.id ?? "";
    await prisma.parentLink.updateMany({ where: { studentId: childId }, data: { status: "APPROVED" } });
    const day = (n: number) => new Date(Date.now() - n * 86_400_000);
    await prisma.attendance.createMany({
      data: [
        { groupId: g.id, userId: u.id, date: day(5), status: "PRESENT", homework: "DONE" },
        { groupId: g.id, userId: u.id, date: day(3), status: "LATE", homework: "NOT_DONE" },
        { groupId: g.id, userId: u.id, date: day(1), status: "ABSENT" },
      ],
    });
    return childId;
  } finally {
    await prisma.$disconnect();
  }
}

test("T-303, T-352: bot xabaridagi «Batafsil» farzandning davomat boʻlimini ochadi; kunlar rangli belgida", async ({
  page,
  request,
}) => {
  const name = `Panel Farzand${String(Date.now())
    .slice(-5)
    .replace(/\d/g, (d) => "abcdefghij"[Number(d)] ?? "a")}`;
  const s = await createStudent(request, { fullName: name, phone: `99890${String(Date.now()).slice(-7)}` });
  const parent = await requestParentLink(request, s.tg, `99893${String(Date.now()).slice(-7)}`);
  const childId = await seed(s.tg);
  await openAsTelegram(page, { id: parent.id, first_name: "Ota" }, `/?child=${childId}&tab=davomat`);
  const child = page.getByTestId("child").filter({ hasText: name });
  await expect(child.getByRole("tab", { name: "Davomat" })).toHaveAttribute("aria-selected", "true");
  const att = child.getByTestId("child-attendance");
  const days = att.getByTestId("child-day");
  await expect(days).toHaveCount(3);
  await expect(days.first()).toContainText("Kelmadi");
  await page.screenshot({ path: "e2e/.results/miniapp-parent-panel.png", fullPage: true });

  // T-352: aynan qaysi kuni uy vazifasini qilmagani
  await att.getByRole("button", { name: /Vazifa qilmagan\s*1/ }).click();
  await expect(days).toHaveCount(1);
  await expect(days).toContainText(/\d+-[a-z]+, [a-z]+/);
  await expect(days).toContainText("Vazifa qilinmagan");
  await page.screenshot({ path: "e2e/.results/miniapp-parent-homework-days.png", fullPage: true });
});
