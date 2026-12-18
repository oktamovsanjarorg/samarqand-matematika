import { expect, test, type Page } from "@playwright/test";
import { createStudent, requestParentLink } from "./api";
import { newTgId, openAsTelegram } from "./telegram";

/** Kirish javobini ushlab turadi: ilova shu vaqt ichida faqat keshdan chizilishi mumkin */
async function holdLogin(page: Page) {
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/auth/telegram", async (route) => {
    await held;
    await route.continue();
  });
  return release;
}

test("T-191: qayta ochilganda oxirgi holat kirishni kutmasdan chiziladi, boshqa akkauntga ko'rinmaydi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Kesh Tekshiruvchi", phone: "998901112291" });
  await openAsTelegram(page, { id: s.tg, first_name: "Kesh" });
  await expect(page.getByText("Salom, Kesh")).toBeVisible();
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).join())).toContain(`skd-q:${s.tg}`);

  // Qayta ochish: kirish javobi ushlab turiladi, sahifa baribir keshdan chiziladi.
  // t1218: sahifa so'rovlari kirishni kutmay initData bilan (tma) ketadi va 401 olmaydi
  const early: { status: number; auth: string }[] = [];
  page.on("response", async (r) => {
    if (!r.url().includes("/api/me/")) return;
    early.push({ status: r.status(), auth: (await r.request().headerValue("authorization")) ?? "" });
  });
  const release = await holdLogin(page);
  await openAsTelegram(page, { id: s.tg, first_name: "Kesh" });
  await expect(page.getByText("Salom, Kesh")).toBeVisible();
  await expect(page.getByRole("navigation")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/miniapp-instant-cache.png" });
  await expect.poll(() => early.length).toBeGreaterThan(0);
  expect(early.every((x) => x.status === 200 && x.auth.startsWith("tma "))).toBe(true);
  release();

  // Shu telefonda boshqa akkaunt: oldingi o'quvchining ma'lumoti chizilmaydi
  const releaseOther = await holdLogin(page);
  await openAsTelegram(page, { id: newTgId(), first_name: "Boshqa" });
  await page.waitForTimeout(500);
  await expect(page.getByText("Salom, Kesh")).toHaveCount(0);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  releaseOther();
});

test("t1218: ota-ona keshdan ochilganda kirishni kutmay o'z sahifasini ko'radi, o'quvchi so'rovlari ketmaydi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Kesh Farzand", phone: "998901112292" });
  const parent = await requestParentLink(request, s.tg, "998901112293");
  await openAsTelegram(page, parent);
  const farzandim = page.getByRole("navigation").getByRole("link", { name: "Farzandim" });
  await expect(farzandim).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => Object.keys(localStorage).join()))
    .toContain(`skd-q:${parent.id}`);

  // Qayta ochish: kirish ushlab turilgan paytda ham ota-ona menyusi, o'quvchi ro'yxatlari so'ralmaydi
  const student: string[] = [];
  page.on("request", (r) => {
    if (/\/api\/(quick-tests|weekly|mocks|me\/school|me\/stats|me\/parent-invite)/.test(r.url()))
      student.push(r.url());
  });
  const logins: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/auth/telegram")) logins.push(r.url());
  });
  const release = await holdLogin(page);
  await openAsTelegram(page, parent);
  await expect(farzandim).toBeVisible();
  release();
  await page.waitForLoadState("networkidle");
  expect(student).toEqual([]);
  // Bitta kirish: 403 dan keyin qayta kirish yo'q
  expect(logins.length).toBe(1);
});
