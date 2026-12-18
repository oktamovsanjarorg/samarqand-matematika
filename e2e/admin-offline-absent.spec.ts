import { PrismaClient } from "@samarqand/db";
import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin, requestParentLink } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-283: offline testga kelmaganlar ota-onasiga izoh bilan ogohlantirish", async ({ page, request }) => {
  const t = Math.random().toString(36).slice(2, 7).replace(/\d/g, "x");
  const admin = await adminHeaders(request);
  const came = await createStudent(request, {
    fullName: `Keldi ${t}ov`,
    phone: `99890${String(Date.now()).slice(-7)}`,
  });
  const absent = await createStudent(request, {
    fullName: `Kelmadi ${t}ov`,
    phone: `99891${String(Date.now()).slice(-7)}`,
  });
  await requestParentLink(request, absent.tg, `99893${String(Date.now()).slice(-7)}`);
  const prisma = new PrismaClient();
  const g = await prisma.group.create({ data: { name: `${E2E_PREFIX}Kelmagan ${t}` } });
  try {
    for (const s of [came, absent])
      await prisma.user.update({
        where: { telegramId: BigInt(s.tg) },
        data: { student: { update: { groupId: g.id } } },
      });
    await prisma.parentLink.updateMany({
      where: { student: { user: { telegramId: BigInt(absent.tg) } } },
      data: { status: "APPROVED" },
    });
  } finally {
    await prisma.$disconnect();
  }
  const test_ = await apiPost<{ id: string }>(request, "/admin/offline-tests", admin, {
    title: `${E2E_PREFIX}Haftalik ${t}`,
    date: "2026-12-05",
    csv: `Ism;Q1;Q2\nKeldi ${t}ov;1;0\n`,
    sections: [],
    groupIds: [g.id],
  });

  await loginAdmin(page, request, `offline/${test_.id}`);
  await page.getByTestId("offline-absent-row").click();
  const box = page.getByTestId("offline-absent");
  await expect(box).toContainText("Testga kelmaganlar: 1");
  await expect(box).toContainText(`Kelmadi ${t}ov`);
  await expect(box).not.toContainText(`Keldi ${t}ov`);
  await box.getByLabel("Izoh (ixtiyoriy)").fill("Dushanba qayta topshiradi");
  await page.screenshot({ path: "e2e/.results/admin-offline-absent.png" });
  await box.getByRole("button", { name: "Ota-onalariga ogohlantirish (1)" }).click();
  await expect(box.getByRole("status")).toContainText("1 ta oʻquvchining ota-onasiga yuborildi");
  await expect(box).toContainText("xabar ketdi");
  await expect(box.getByRole("button", { name: "Ota-onalariga ogohlantirish (0)" })).toBeDisabled();
});
