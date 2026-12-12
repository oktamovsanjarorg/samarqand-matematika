import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import {
  adminHeaders,
  adminNav,
  apiPost,
  createStudent,
  internal,
  loginAdmin,
  requestParentLink,
} from "./api";
import { violations } from "./axe";

const API = "http://127.0.0.1:4300/api";
const stamp = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

/** Tasdiqlangan ota-ona botga yozadi (BR-X01) */
async function parentWrites(request: APIRequestContext, tg: number, name: string) {
  const parent = await requestParentLink(request, tg, "998901112252");
  const h = await adminHeaders(request);
  const links = (await (
    await request.get(`${API}/admin/parent-links?status=PENDING`, { headers: h })
  ).json()) as {
    id: string;
    studentName: string;
  }[];
  await apiPost(
    request,
    `/admin/parent-links/${links.find((l) => l.studentName === name)?.id}/approve`,
    h,
    {},
  );
  const sent = await request.post(`${API}/internal/message`, {
    headers: internal(),
    data: { from: parent, text: "Farzandim bugun kasal, darsga bormaydi" },
  });
  expect(await sent.json()).toEqual({ status: "sent" });
}

/** T-380: Telegram kabi: o'quvchi sahifasiga tugma; tungi rejimda ham o'qiladi */
async function checkDark(page: Page) {
  await expect(page.getByRole("link", { name: "Oʻquvchi sahifasi" })).toBeVisible();
  await page.evaluate(() => document.documentElement.setAttribute("data-scheme", "dark"));
  // Rang o'tishi (transition) tugasin
  await page.waitForTimeout(600);
  expect(await violations(page, "/messages tungi")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/admin-messages-dark.png" });
  await page.evaluate(() => document.documentElement.setAttribute("data-scheme", "light"));
}

test("T-359, BR-X03: ustoz xabarni ko'radi, javob yozadi, suhbat navbatdan chiqadi", async ({
  page,
  request,
}) => {
  const name = `Yozishma ${stamp()}`;
  const s = await createStudent(request, { fullName: name, phone: "998901112251" });
  await apiPost(request, "/me/messages", s.headers, { text: "Assalomu alaykum, ertaga dars soat nechada?" });
  await parentWrites(request, s.tg, name);

  await loginAdmin(page, request);
  await expect(page.getByTestId("todo").filter({ hasText: "Javob kutayotgan xabarlar" })).toBeVisible();
  await adminNav(page, "Xabarlar");
  await page.getByLabel("Qidirish").fill(name);
  const rows = page.getByTestId("thread-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: "Ota-ona" })).toContainText("Farzandim bugun kasal");
  // Telefonda uzun xabar ro'yxatni ekrandan toshirmaydi: son ko'rinib turadi
  await expect(rows.first().getByLabel("1 ta javobsiz xabar")).toBeInViewport({ ratio: 1 });
  const extra = () => document.documentElement.scrollWidth - document.documentElement.clientWidth;
  expect(await page.evaluate(extra)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: "e2e/.results/admin-messages-list.png" });

  await rows.filter({ hasText: "ertaga dars" }).click();
  const log = page.getByTestId("messages");
  await expect(log).toContainText("ertaga dars soat nechada?");
  await expect(log).toContainText("Bugun");
  // Yuborilmagan matn sahifa yangilansa ham turadi
  await page.getByLabel("Javob matni").fill("Vaalaykum assalom. Soat 9 da");
  await page.reload();
  await expect(page.getByLabel("Javob matni")).toHaveValue("Vaalaykum assalom. Soat 9 da");
  await page.getByRole("button", { name: "Yuborish" }).click();
  await expect(log).toContainText("Soat 9 da");
  await expect(page.getByLabel("Javob matni")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Javob shart emas" })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-messages-thread.png" });
  expect(await violations(page, "/messages/:id")).toEqual([]);

  await page.setViewportSize({ width: 1366, height: 860 });
  await page.getByLabel("Qidirish").fill(name);
  await page.getByRole("button", { name: "Javob kutmoqda" }).click();
  await expect(rows).toHaveCount(1);
  await rows.click();
  await expect(log).toContainText("Farzandim bugun kasal");
  await page.screenshot({ path: "e2e/.results/admin-messages-desktop.png" });
  await checkDark(page);
  await page.getByRole("button", { name: "Javob shart emas" }).click();
  await expect(rows).toHaveCount(0);
});

test("T-359, T-382: o'quvchi sahifasidan yangi suhbat; bot xabari va ilovadagi ishlar ko'rinadi", async ({
  page,
  request,
}) => {
  const name = `Boshlash ${stamp()}`;
  await createStudent(request, { fullName: name, phone: "998901112253" });
  const h = await adminHeaders(request);
  const res = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(name)}`, {
    headers: h,
  });
  const [row] = (await res.json()) as { id: string }[];
  await apiPost(request, `/admin/students/${row?.id}/accept`, h, {});
  await loginAdmin(page, request, `students/${row?.id}`);
  await page.getByRole("link", { name: "Xabar yozish" }).click();
  // T-382: bot yuborgani va ilovadagi ishlar ham shu suhbatda
  const log = page.getByTestId("messages");
  await expect(log).toContainText("Hali yozishma yoʻq");
  await expect(log).toContainText("🤖 Bot");
  await expect(log).toContainText("Botga kirdi");
  await page.screenshot({ path: "e2e/.results/admin-messages-activity.png" });
  await page.getByLabel("Javob matni").fill("Ertaga darsga keling");
  await page.getByRole("button", { name: "Yuborish" }).click();
  await expect(page.getByTestId("messages")).toContainText("Ertaga darsga keling");
});

test("T-383: Yangi xabar: botdagi oʻquvchini topib suhbat ochiladi", async ({ page, request }) => {
  const name = `Yangisi ${stamp()}`;
  await createStudent(request, { fullName: name, phone: "998901112383" });
  await loginAdmin(page, request, "messages");
  await page.getByRole("button", { name: "Yangi xabar" }).click();
  const box = page.getByTestId("new-chat");
  await box.getByLabel("Kimga").fill(name);
  await expect(box.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  expect(await violations(page, "yangi xabar")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/admin-messages-new.png" });
  await box.getByRole("link", { name: new RegExp(name) }).click();
  await expect(page.getByRole("region", { name: `Suhbat: ${name}` })).toBeVisible();
  await page.getByLabel("Javob matni").fill("Salom, darsga keling");
  await page.getByRole("button", { name: "Yuborish" }).click();
  await expect(page.getByTestId("messages")).toContainText("Salom, darsga keling");
});
