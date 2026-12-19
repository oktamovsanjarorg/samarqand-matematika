import { expect, test } from "@playwright/test";
import { PrismaClient } from "@samarqand/db";
import { adminHeaders, adminNav, apiPost, createStudent, loginAdmin } from "./api";
import { violations } from "./axe";
import { E2E_PREFIX } from "./telegram";
import { notebookPng } from "./weekly-seed";

const API = "http://127.0.0.1:4300/api";

test("T-116: ustoz guruhga eʼlon yozadi, kimga borishini koʻradi va tasdiqlab yuboradi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  // Ismda raqam bo'lmaydi: vaqt belgisini harflarga aylantiramiz
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  await createStudent(request, { fullName: `Elon Oquvchi${stamp}` });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const [s] = (await found.json()) as { id: string }[];
  await apiPost(request, `/admin/students/${s?.id}/accept`, admin, {});
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Eʼlon ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: [s?.id] });

  await loginAdmin(page, request);
  // T-119: guruh sahifasidan "Guruhga eʼlon": guruh oldindan tanlangan
  await adminNav(page, "Guruhlar");
  await page.getByRole("link", { name: `${E2E_PREFIX}Eʼlon ${stamp}` }).click();
  await page.screenshot({ path: "e2e/.results/admin-group-broadcast-link.png" });
  await page.getByRole("tab", { name: "Sozlash" }).click();
  await page.getByRole("link", { name: "Guruhga eʼlon" }).click();
  const groups = page.getByRole("group", { name: "Guruh", exact: true });
  await expect(groups.getByRole("button", { name: `${E2E_PREFIX}Eʼlon ${stamp}` })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByLabel("Eʼlon matni").fill("Ertaga dars soat 15:00 da");
  const audience = page.getByRole("group", { name: "Kimga", exact: true });
  await audience.getByRole("button", { name: "Oʻquvchilar", exact: true }).click();
  // T-130: tugma standart holatda yoqilgan
  await expect(page.getByLabel("Xabar ostida “Ilovani ochish” tugmasi")).toBeChecked();
  await expect(page.getByTestId("broadcast-count")).toContainText("1 kishiga boradi");
  await page.getByRole("button", { name: "1 kishiga yuborish" }).click();
  await expect(page.getByText("1 kishiga yuboriladi. 48 soat ichida qaytarib olsa boʻladi.")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-broadcast.png", fullPage: true });
  await page.getByRole("button", { name: "Ha, yuborish" }).click();
  // e2e'da bot o'chiq (T-092): Telegram qabul qilmaydi, lekin qabul qiluvchi soni to'g'ri
  await expect(page.getByTestId("broadcast-done")).toContainText("Yuborildi: 0/1");
  await expect(page.getByLabel("Eʼlon matni")).toHaveValue("");
  // T-117: tarixda yangi e'lon birinchi turadi
  const row = page.getByTestId("broadcast-row").first();
  await expect(row).toContainText("Ertaga dars soat 15:00 da");
  await expect(row).toContainText(`Oʻquvchilarga · ${E2E_PREFIX}Eʼlon ${stamp} · 0/1 yetdi`);
  await page.screenshot({ path: "e2e/.results/admin-broadcast-history.png", fullPage: true });
});

test("T-137: bosh sahifadan ota-onasi ulanmaganlarga eslatma: auditoriya va matn tayyor", async ({
  page,
  request,
}) => {
  // Ota-onasi ulanmagan, qabul qilingan o'quvchi: havola ko'rinishi va oluvchi bo'lishi uchun
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  await createStudent(request, { fullName: `Ulanmagan Oquvchi${stamp}` });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const [s] = (await found.json()) as { id: string }[];
  // BR-S13: e'lon faqat faol guruhdagi o'quvchiga boradi
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Ulanmagan ${stamp}`,
  });
  await apiPost(request, `/admin/students/${s?.id}/accept`, admin, { groupId: g.id });

  await loginAdmin(page, request);
  await page.getByRole("link", { name: "Ulanmaganlarga eslatma" }).click();
  await expect(page).toHaveURL(/\/broadcast\?audience=unlinked$/);
  const chip = page.getByRole("button", { name: "Ota-onasi ulanmaganlar" });
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Eʼlon matni")).toHaveValue(/botga \/ota yuboring/);
  await expect(page.getByText(/[1-9]\d* kishiga boradi/)).toBeVisible();
  await expect(page.getByRole("button", { name: /kishiga yuborish/ })).toBeEnabled();
  await page.screenshot({ path: "e2e/.results/admin-broadcast-unlinked.png" });
});

test("T-289: e'lon keyinroq yuborishga rejalashtiriladi, ro'yxatda ko'rinadi va bekor qilinadi", async ({
  page,
  request,
}) => {
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const admin = await adminHeaders(request);
  await createStudent(request, { fullName: `Reja Oquvchi${stamp}` });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const [s] = (await found.json()) as { id: string }[];
  await apiPost(request, `/admin/students/${s?.id}/accept`, admin, {});
  await loginAdmin(page, request, "broadcast");
  const text = `Ertaga test bor ${stamp}`;
  await page.getByLabel("Eʼlon matni").fill(text);
  await page.getByRole("button", { name: "Vaqtini belgilash" }).click();
  await expect(page.getByLabel("Qachon yuborilsin")).toHaveValue(/T08:00$/);
  await page.getByRole("button", { name: "Rejalashtirish" }).click();
  const row = page.getByTestId("scheduled-row").filter({ hasText: text });
  await expect(row).toContainText("08:00");
  await expect(page.getByLabel("Eʼlon matni")).toHaveValue("");
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-broadcast-scheduled.png" });
  await row.getByRole("button", { name: "Rejalashtirilgan eʼlonni bekor qilish" }).click();
  await expect(row).toHaveCount(0);
});

test("T-363, BR-N01: tayyor matn, qalin, ism, rasm va ko'rinish; sinov, kimga yetgani va qayta ishlatish", async ({
  page,
  request,
  browser,
}) => {
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const admin = await adminHeaders(request);
  const name = `Boy Oquvchi${stamp}`;
  await createStudent(request, { fullName: name });
  const found = await request.get(`${API}/admin/students?filter=all&q=${stamp}`, { headers: admin });
  const [s] = (await found.json()) as { id: string }[];
  await apiPost(request, `/admin/students/${s?.id}/accept`, admin, {});
  const group = `${E2E_PREFIX}Boy ${stamp}`;
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: group });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: [s?.id] });

  await loginAdmin(page, request, `broadcast?group=${g.id}`);
  await page.getByRole("button", { name: "Yigʻilish" }).click();
  const text = page.getByLabel("Eʼlon matni");
  await expect(text).toHaveValue(/\{ism\}/);
  await text.fill(`Salom ${stamp} `);
  await page.getByRole("button", { name: "Ismi" }).click();
  await expect(text).toHaveValue(`Salom ${stamp} {ism}`);
  await text.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 5));
  await page.getByRole("button", { name: "Qalin" }).click();
  await expect(text).toHaveValue(`**Salom** ${stamp} {ism}`);
  await page
    .getByLabel("Eʼlon rasmi", { exact: true })
    .setInputFiles({ name: "r.png", mimeType: "image/png", buffer: await notebookPng(browser) });

  const preview = page.getByTestId("broadcast-preview");
  await expect(preview.locator("img")).toBeVisible();
  await expect(preview).toContainText(`Salom ${stamp} Ism Familiya`);
  await expect(preview.getByText("Salom", { exact: true })).toHaveCSS("font-weight", "700");
  await page.screenshot({ path: "e2e/.results/admin-broadcast-rich.png", fullPage: true });
  expect(await violations(page, "/broadcast")).toEqual([]);

  // e2e'da bot o'chiq: sinov yetmagani aytiladi
  await page.getByRole("button", { name: "Avval oʻzimga yuborib koʻrish" }).click();
  await expect(page.getByText("Sizga yetmadi")).toBeVisible();
  await page.getByRole("button", { name: /kishiga yuborish/ }).click();
  await page.getByRole("button", { name: "Ha, yuborish" }).click();
  const row = page.getByTestId("broadcast-row").filter({ hasText: stamp });
  await expect(row).toContainText("0/1 yetdi");
  await row.getByRole("button", { name: "Kimga yetdi" }).click();
  await expect(row).toContainText(name);
  await expect(row).toContainText("yetmadi");
  // Hech kimga yetmagan e'lonni qaytarib olish tugmasi yo'q
  await expect(row.getByRole("button", { name: "Qaytarib olish" })).toHaveCount(0);
  await row.getByRole("button", { name: "Qayta ishlatish" }).click();
  await expect(text).toHaveValue(`**Salom** ${stamp} {ism}`);
  await expect(preview.locator("img")).toBeVisible();
});

test("T-363, BR-N02: yetgan e'lon tasdiq bilan qaytarib olinadi", async ({ page, request }) => {
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const s = await createStudent(request, { fullName: `Qaytar Oquvchi${stamp}` });
  const prisma = new PrismaClient();
  try {
    const u = await prisma.user.findUniqueOrThrow({ where: { telegramId: BigInt(s.tg) } });
    await prisma.broadcast.create({
      data: {
        text: `Xato xabar ${stamp}`,
        audience: "students",
        recipients: 1,
        sent: 1,
        deliveries: { create: { userId: u.id, chatId: BigInt(s.tg), messageId: 1 } },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
  await loginAdmin(page, request, "broadcast");
  const row = page.getByTestId("broadcast-row").filter({ hasText: stamp });
  await row.getByRole("button", { name: "Qaytarib olish" }).click();
  await row.getByRole("button", { name: "Ha, qaytarib olish" }).click();
  await expect(row).toContainText("Qaytarib olingan");
  await expect(row.getByRole("button", { name: "Qaytarib olish" })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-broadcast-recalled.png" });
});
