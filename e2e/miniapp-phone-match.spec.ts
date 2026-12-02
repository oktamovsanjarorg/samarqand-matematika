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

test("T-224, BR-S11: ota-ona raqami ro'yxatda: 'ota-onasiman' deb tanlaydi va kabinet ochiladi", async ({
  page,
  request,
}) => {
  const [kid, mom] = [phone9(), phone9()];
  const name = await rosterStudent(request, kid, mom);
  const id = newTgId();
  await openAsTelegram(page, { id, first_name: "Ona" });
  await page.getByRole("button", { name: "Raqamni ulashish" }).click();
  await sharePhone(request, id, `998${mom}`);

  await expect(page.getByText("Bu raqam ustoz roʻyxatida bor. Siz kimsiz?")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("button", { name: /Men ota-onasiman/ })).toContainText(name);
  await expect(page.getByRole("button", { name: /Men shu oʻquvchiman/ })).toHaveCount(0);
  expect(await violations(page, "phone-match")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/miniapp-phone-match-parent.png" });
  await page.getByRole("button", { name: /Men ota-onasiman/ }).click();
  await expect(page.getByText(name).first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Siz kimsiz?")).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/miniapp-phone-match-parent-home.png" });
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

  const me = page.getByRole("button", { name: /Men shu oʻquvchiman/ });
  await expect(me).toContainText(name, { timeout: 10_000 });
  await page.screenshot({ path: "e2e/.results/miniapp-phone-match-self.png" });
  await me.click();
  await expect(page.getByRole("navigation")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByPlaceholder("Masalan: Aziz Karimov")).toHaveCount(0);
});
