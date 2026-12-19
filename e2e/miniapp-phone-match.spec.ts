import { PrismaClient } from "@samarqand/db";
import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, sharePhone } from "./api";
import { violations } from "./axe";
import { newTgId, openAsTelegram } from "./telegram";

const phone9 = () => `95${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;

/** Ustoz ro'yxatidagi o'quvchi: o'z raqami va ota-ona raqami bilan (T-224) */
async function rosterStudent(request: Parameters<typeof adminHeaders>[0], kid: string, mom: string) {
  const admin = await adminHeaders(request);
  // Ism faqat harflardan: raqam oxiridagi uch xonani harfga aylantiramiz
  const tag = [...kid.slice(-3)].map((d) => "abcdefghij"[Number(d)]).join("");
  const name = `Roʻyxat Bola${tag}`;
  const out = await apiPost<{ created: { id: string }[] }>(request, "/admin/students/bulk", admin, {
    text: `${name}, ${kid}`,
  });
  const userId = out.created[0]?.id;
  expect(userId).toBeTruthy();
  const prisma = new PrismaClient();
  await prisma.studentProfile.update({
    where: { userId },
    data: { parentPhones: [`+998${mom}`] },
  });
  await prisma.$disconnect();
  return name;
}

test("BR-S05, T-372: ota-ona raqami ro'yxatda bo'lsa ham ilovadan ota-ona bo'lib kirilmaydi, havola so'raladi", async ({
  page,
  request,
}) => {
  const [kid, mom] = [phone9(), phone9()];
  const name = await rosterStudent(request, kid, mom);
  const id = newTgId();
  await openAsTelegram(page, { id, first_name: "Ona" });
  await page.getByRole("button", { name: "Raqamni ulashish" }).click();
  await sharePhone(request, id, `998${mom}`);

  await expect(page.getByPlaceholder("Masalan: Aziz Karimov")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Ota-onamisiz?")).toBeVisible();
  await expect(page.getByRole("button", { name: /ota-onasiman/ })).toHaveCount(0);
  await expect(page.getByText(name)).toHaveCount(0);
  expect(await violations(page, "onboarding")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/miniapp-parent-hint.png" });
});

test("T-224, BR-S11: o'quvchi raqami ro'yxatda: 'men shu o'quvchiman' desa ism so'ralmaydi", async ({
  page,
  request,
}) => {
  const kid = phone9();
  const name = await rosterStudent(request, kid, phone9());
  const id = newTgId();
  await openAsTelegram(page, { id, first_name: "Bola" });
  await page.getByRole("button", { name: "Raqamni ulashish" }).click();
  await sharePhone(request, id, `998${kid}`);

  const me = page.getByRole("button", { name: new RegExp(name) });
  await expect(me).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Bu sizmisiz?" })).toBeVisible();
  // R-03: ro'yxatdagi o'quvchiga qadam sanog'i chiqmaydi
  await expect(page.getByText("2/2")).toHaveCount(0);
  expect(await violations(page, "onboarding-match")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/miniapp-phone-match-self.png" });
  await me.click();
  // t1218 (BR-S13): ro'yxatdagi yozuv guruhsiz: onboarding tugadi, keyingi ekran "guruhga qo'shilmagansiz"
  await expect(page.getByTestId("not-member")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByPlaceholder("Masalan: Aziz Karimov")).toHaveCount(0);
});
