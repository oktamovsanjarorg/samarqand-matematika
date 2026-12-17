import { PrismaClient } from "@samarqand/db";
import { expect, test } from "@playwright/test";
import { createStudent, requestParentLink } from "./api";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);
const dateOnly = (d: Date) => new Date(new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 10));

/** Uch hafta: 50%, 60% va shu hafta 80% tez test; davomat va uy vazifasi */
async function seed(tg: number) {
  const prisma = new PrismaClient();
  try {
    const g = await prisma.group.create({ data: { name: `${E2E_PREFIX}Osish ${Date.now()}` } });
    const u = await prisma.user.update({
      where: { telegramId: BigInt(tg) },
      data: { student: { update: { groupId: g.id } } },
      select: { id: true, student: { select: { id: true } } },
    });
    await prisma.parentLink.updateMany({
      where: { studentId: u.student?.id ?? "" },
      data: { status: "APPROVED" },
    });
    const tests: string[] = [];
    for (const [days, score, title] of [
      [14, 5, "Kasrlar"],
      [7, 6, "Tenglamalar"],
      [0, 8, "Foizlar"],
    ] as const) {
      const t = await prisma.quickTest.create({
        data: {
          title: `${E2E_PREFIX}${title}`,
          questionCount: 10,
          sections: [],
          publishedAt: ago(days),
          closesAt: ago(days),
          groupIds: [g.id],
          attempts: { create: { userId: u.id, submittedAt: ago(days), score, maxScore: 10 } },
        },
      });
      tests.push(t.id);
      await prisma.attendance.create({
        data: {
          groupId: g.id,
          userId: u.id,
          date: dateOnly(ago(days)),
          status: days === 7 ? "ABSENT" : "PRESENT",
          homework: days === 7 ? null : "DONE",
        },
      });
    }
    return tests;
  } finally {
    await prisma.$disconnect();
  }
}

async function remove(ids: string[]) {
  const prisma = new PrismaClient();
  await prisma.quickTest.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
}

test("T-350, BR-PA02: ota-ona farzandining shu oyi, testlari va butun davrini koʻradi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Osish Farzand", phone: "998901112350" });
  const parent = await requestParentLink(request, s.tg, "998935550350");
  const ids = await seed(s.tg);
  try {
    await page.setViewportSize({ width: 360, height: 1500 });
    await openAsTelegram(page, { id: parent.id, first_name: "Ota" }, "/profile");
    await page
      .getByTestId("parent-child")
      .getByRole("button", { name: /Osish Farzand/ })
      .click();
    const child = page.getByTestId("child");
    // Umumiy: shu oy panjarasi va oxirgi test
    await expect(child.getByTestId("child-month")).toContainText("tasiga keldi");
    await expect(child.getByTestId("child-last-test")).toContainText("Foizlar");
    await expect(child.getByTestId("child-last-test")).toContainText("8/10");
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "e2e/.results/parent-overview.png" });

    // T-355: boshqa oylar bitta havolada: butun davr yakuni va oylar jadvali
    await child.getByRole("button", { name: "Oylar" }).click();
    const all = page.getByTestId("growth-all");
    await expect(all).toContainText("63%");
    await expect(all).toContainText("2 tadan 2 ta");
    await expect(all.getByTestId("history-months").getByRole("row").nth(1)).toBeVisible();
    await page.screenshot({ path: "e2e/.results/parent-growth-all.png" });
    await page.keyboard.press("Escape");
    await expect(all).toHaveCount(0);

    // Testlar: oylar bo'yicha o'rtacha va hamma natija, yangisi birinchi
    await child.getByRole("tab", { name: "Testlar" }).click();
    await expect(child.getByTestId("child-months")).toContainText("%");
    const rows = child.getByTestId("child-test");
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toContainText("Foizlar");
    await expect(rows.last()).toContainText("5/10");
    await page.screenshot({ path: "e2e/.results/parent-tests.png" });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  } finally {
    await remove(ids);
  }
});
