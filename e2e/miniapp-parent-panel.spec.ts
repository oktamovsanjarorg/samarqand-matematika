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

/** n kun oldingi dars kuni "KK.OO" (seed bilan bir xil: UTC sanasi) */
const dayMonth = (n: number) => {
  const iso = new Date(Date.now() - n * 86_400_000).toISOString();
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
};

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
  await expect(att).toContainText("Oxirgi 30 kun: keldi 1, kechikdi 1, kelmadi 1");
  await expect(att.getByRole("listitem")).toHaveCount(3);
  await expect(att.getByRole("listitem").first()).toContainText("Kelmadi");
  await expect(child.getByTestId("child-tiles")).toContainText("67%");
  await page.screenshot({ path: "e2e/.results/miniapp-parent-panel.png", fullPage: true });

  // T-352: uy vazifasi sanog'i va aynan qaysi kuni qilmagani
  await expect(att).toContainText("Uy vazifasi: 2 tadan 1 tasini bajargan");
  await att.getByRole("button", { name: "Vazifa qilmagan 1" }).click();
  await expect(att.getByRole("listitem")).toHaveCount(1);
  await expect(att.getByRole("listitem")).toContainText(dayMonth(3));
  await expect(att.getByRole("listitem")).toContainText("Vazifa bajarilmagan");
  await page.screenshot({ path: "e2e/.results/miniapp-parent-homework-days.png", fullPage: true });
});
