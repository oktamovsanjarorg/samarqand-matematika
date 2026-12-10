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

test("T-350, BR-PA02: ota-ona farzandining haftalik va oylik oʻsishini koʻradi", async ({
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
      .getByRole("link", { name: /Osish Farzand/ })
      .click();
    const growth = page.getByTestId("child-growth");
    const period = growth.getByTestId("growth-period");
    const head = growth.getByTestId("growth-headline");
    await expect(head).toContainText("Shu hafta");
    await expect(head).toContainText("80%");
    await expect(head.getByTestId("growth-change")).toContainText("60% dan 80% ga oshdi");
    // Kundalik: bugungi qatorda davomat, uy vazifasi va test natijasi
    const today = period.getByTestId("diary-day").filter({ hasText: "Foizlar" });
    await expect(today).toContainText("Keldi");
    await expect(today).toContainText("Vazifa bajarilgan");
    await expect(today).toContainText("8/10");
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "e2e/.results/parent-growth-week.png" });

    // O'tgan hafta ustuni: natija va kelmagan darsi
    await growth.getByRole("group", { name: "Testlar oʻrtachasi" }).getByRole("button").nth(6).click();
    await expect(head).toContainText("60%");
    await expect(head).toContainText("50% dan 60% ga oshdi");
    await expect(period).toContainText("Kelmadi");
    await page.screenshot({ path: "e2e/.results/parent-growth-prev.png" });

    await growth.getByRole("button", { name: "Keyingi hafta" }).click();
    await expect(head).toContainText("Shu hafta");
    await expect(growth.getByRole("button", { name: "Keyingi hafta" })).toBeDisabled();

    await growth.getByRole("button", { name: "Oylik" }).click();
    await expect(head).toContainText("Shu oy");
    await expect(growth.getByRole("group", { name: "Davomat" }).getByRole("button")).toHaveCount(6);
    await page.screenshot({ path: "e2e/.results/parent-growth-month.png" });

    // T-355: butun davr: uch haftaning hammasi va oylar jadvali
    await growth.getByRole("button", { name: "Butun davr" }).click();
    const all = growth.getByTestId("growth-all");
    await expect(all).toContainText("63%");
    await expect(all).toContainText("2 tadan 2 ta");
    await expect(all.getByTestId("history-months").getByRole("row").nth(1)).toBeVisible();
    await page.screenshot({ path: "e2e/.results/parent-growth-all.png" });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    // Tez test natijasi Natijalar bo'limida ham bor
    await page.getByTestId("child").getByRole("tab", { name: "Natijalar" }).click();
    await expect(page.getByTestId("child-results")).toContainText("Foizlar");
  } finally {
    await remove(ids);
  }
});
