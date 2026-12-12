import { PrismaClient } from "@samarqand/db";
import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, requestParentLink } from "./api";
import { violations } from "./axe";
import { openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("BR-S09, T-372: ilova ochiq turganda ajratilgan ota-onada bo'sh kabinet qolmaydi, boshlang'ich sahifa chiqadi", async ({
  page,
  request,
}) => {
  const name = "Ajralgan Farzand";
  const s = await createStudent(request, { fullName: name, phone: "998935550372" });
  const parent = await requestParentLink(request, s.tg, "998977770372");
  const admin = await adminHeaders(request);
  const prisma = new PrismaClient();
  const link = await prisma.parentLink.findFirstOrThrow({
    where: { parent: { telegramId: BigInt(parent.id) } },
  });
  await prisma.$disconnect();
  await apiPost(request, `/admin/parent-links/${link.id}/approve`, admin, {});

  await page.clock.install();
  await openAsTelegram(page, parent);
  await expect(page.getByTestId("child")).toContainText(name);
  expect((await request.delete(`${API}/admin/parent-links/${link.id}`, { headers: admin })).ok()).toBe(true);

  // Ota-ona ilovani yopmagan. Bir daqiqadan keyin (ma'lumot yangilanadigan vaqt) sahifalar orasida yuradi
  await page.clock.fastForward(61_000);
  await page.getByRole("link", { name: "Ustozga yozish" }).click();
  // Qayta kirish shu sahifaning o'zida ham boshlanishi mumkin: unda "Asosiy" tugmasi endi yo'q
  const home = page.getByRole("link", { name: "Asosiy" });
  const start = page.getByPlaceholder("Masalan: Aziz Karimov");
  await expect(home.or(start)).toBeVisible();
  if (!(await start.isVisible())) await home.click({ timeout: 3000 }).catch(() => undefined);
  await expect(start).toBeVisible();
  await expect(page.getByText("Ota-onamisiz?")).toBeVisible();
  await expect(page.getByText(name)).toHaveCount(0);
  await expect(page.getByText(/Farzand.*ulanmagan/)).toHaveCount(0);
  expect(await violations(page, "ajratilgan")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/miniapp-parent-detached.png" });
});
