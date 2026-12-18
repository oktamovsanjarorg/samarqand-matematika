import { PrismaClient } from "@samarqand/db";
import { expect, test } from "@playwright/test";
import { createStudent } from "./api";
import { violations } from "./axe";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

const day = (ago: number) => new Date(new Date(Date.now() - ago * 24 * 3600_000).toISOString().slice(0, 10));

test("T-065: profilda guruh, davomat, ota-ona holati va natijalar tarixi", async ({ page, request }) => {
  const s = await createStudent(request, { fullName: "Profil Egasi", phone: "998901112291" });
  const prisma = new PrismaClient();
  try {
    const g = await prisma.group.create({
      data: { name: `${E2E_PREFIX}Profil guruhi`, schedule: "Du, Chor, Ju 15:00" },
    });
    const u = await prisma.user.update({
      where: { telegramId: BigInt(s.tg) },
      data: { student: { update: { groupId: g.id } } },
      select: { id: true },
    });
    await prisma.attendance.createMany({
      data: [7, 5, 2].map((ago, i) => ({
        groupId: g.id,
        userId: u.id,
        date: day(ago),
        status: (["PRESENT", "LATE", "ABSENT"] as const)[i] ?? "PRESENT",
      })),
    });
  } finally {
    await prisma.$disconnect();
  }
  await openAsTelegram(page, { id: s.tg, first_name: "Profil" }, "/profile");
  const school = page.getByTestId("school");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Profil Egasi");
  await expect(page.getByText("Profil guruhi")).toBeVisible();
  await expect(school).toContainText("Du, Chor, Ju 15:00");
  await expect(page.getByTestId("family")).toContainText("Ota-onam ulanmagan");
  await expect(school.getByRole("button", { name: /Toʻlov/ })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/miniapp-profile-school.png", fullPage: true });
  // R-04: davomat "Natijalar" tabida
  await page
    .getByRole("navigation", { name: "Pastki menyu" })
    .getByRole("link", { name: "Natijalar" })
    .click();
  await page.getByRole("tab", { name: "Davomat" }).click();
  await expect(page).toHaveURL(/\/results\?tab=davomat$/);
  const lessons = page.getByRole("list", { name: "Darslar" }).getByRole("listitem");
  await expect(lessons).toHaveText([/Kelmadi/, /Kechikdi/, /Keldi/]);
  expect(await violations(page, "davomat")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/miniapp-results-attendance.png", fullPage: true });
});
