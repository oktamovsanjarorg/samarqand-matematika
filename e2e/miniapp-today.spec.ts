import { expect, test, type APIRequestContext } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, grantFree } from "./api";
import { violations } from "./axe";
import { E2E_PREFIX, openAsTelegram, setHasPractice } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());

/** Har kuni darsi bor guruhdagi to'liq kirishli o'quvchi, bugungi belgi va izoh bilan */
async function studentWithLesson(request: APIRequestContext) {
  const admin = await adminHeaders(request);
  const s = await createStudent(request, { fullName: "Bugun Oquvchi", phone: "998901110301" });
  await grantFree(request, admin, "Bugun Oquvchi");
  const found = await request.get(`${API}/admin/students?filter=all&q=Bugun%20Oquvchi`, { headers: admin });
  const [me] = (await found.json()) as { id: string }[];
  if (!me) throw new Error("o'quvchi topilmadi");
  const group = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Kechki ${Date.now()}`,
    schedule: "Du/Se/Chor/Pay/Ju/Sha/Yak 23:00",
  });
  await apiPost(request, `/admin/groups/${group.id}/students`, admin, { userIds: [me.id] });
  const res = await request.put(`${API}/admin/groups/${group.id}/attendance`, {
    headers: admin,
    data: {
      date: today(),
      marks: [{ userId: me.id, status: "PRESENT", homework: "PARTIAL", note: "4-misol qolgan" }],
    },
  });
  expect(res.ok()).toBe(true);
  return s;
}

test("R-03: Bugun: keyingi dars, oxirgi dars, yangi natija, AI; Mashq tabi bor", async ({
  page,
  request,
}) => {
  const s = await studentWithLesson(request);
  await setHasPractice(page, true);
  // Boshqa testlar yaratgan ochiq testlar tepadagi blokni egallamasin
  for (const list of ["weekly", "mocks", "quick-tests"])
    await page.route(`**/api/${list}`, (r) => r.fulfill({ json: [] }));
  await page.route("**/api/me/offline-results", (r) =>
    r.fulfill({
      json: [
        {
          id: "o1",
          title: "Dekabr nazorati",
          date: today(),
          questionCount: 30,
          correct: 21,
          percent: 70,
          score: 21,
          scaleMax: 30,
          grade: null,
          place: 8,
          participants: 40,
        },
      ],
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" });

  await expect(page.getByTestId("hero")).toContainText("Salom, Bugun");
  const next = page.getByTestId("next-lesson");
  await expect(next).toContainText("Ertaga 23:00");
  await expect(next.getByRole("list", { name: /Shu oy 1 darsdan 1 tasiga/ })).toBeVisible();
  const last = page.getByTestId("last-lesson");
  await expect(last).toContainText("Darsga keldingiz");
  await expect(last).toContainText("Uy vazifasi chala");
  await expect(last).toContainText("4-misol qolgan");
  await expect(page.getByTestId("new-result")).toContainText("21/30");
  await expect(page.getByTestId("new-result")).toContainText("8-oʻrin");
  await expect(page.getByTestId("access")).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Pastki menyu" });
  await expect(nav.getByRole("link")).toHaveText(["Bugun", "Mashq", "Natijalar", "AI yordamchi", "Profil"]);
  await page.waitForLoadState("networkidle");
  expect(await violations(page, "bugun")).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: "e2e/.results/today.png" });

  await nav.getByRole("link", { name: "Mashq" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mashq" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Mashq" })).toHaveAttribute("aria-current", "page");
  await page.screenshot({ path: "e2e/.results/today-practice.png" });
  await nav.getByRole("link", { name: "Bugun" }).click();
  await page.getByTestId("ask-ai").getByRole("link").click();
  await expect(page).toHaveURL(/\/tutor$/);
});

test("R-03, BR-A04: yangi o'quvchi: ota-ona havolasi birinchi qadam; bo'sh Mashq tabi yo'q", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Yangi Bugun", phone: "998901110302" });
  await setHasPractice(page, false);
  const url = "https://t.me/sinov_bot?start=p_abc";
  await page.route("**/api/me/parent-invite", (r) => r.fulfill({ json: { url, code: "abc" } }));
  await page.setViewportSize({ width: 390, height: 844 });
  await openAsTelegram(page, { id: s.tg, first_name: "Yangi" });

  const access = page.getByTestId("access");
  await expect(page.getByText("Toʻliq ochilishiga 2 qadam qoldi")).toBeVisible();
  await expect(page.getByText("Ota-onangizga havola yuboring")).toBeVisible();
  await expect(access.getByRole("link", { name: /Oylik toʻlov/ })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Pastki menyu" }).getByRole("link")).toHaveText([
    "Bugun",
    "Natijalar",
    "AI yordamchi",
    "Profil",
  ]);
  await expect(page.getByTestId("first-step")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  expect(await violations(page, "bugun-yangi")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/today-new.png" });
  await access.getByRole("button", { name: "Telegramʼda yuborish" }).click();
  const shared = await page.evaluate(() => (window as { __openedTg?: string }).__openedTg);
  expect(shared).toContain(`https://t.me/share/url?url=${encodeURIComponent(url)}`);
});

test("R-03: botdagi eski tugmalar o'z sahifasini ochadi, eski Darslar manzili Mashqqa o'tadi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Tugma Sinov", phone: "998901110303" });
  await openAsTelegram(page, { id: s.tg, first_name: "Tugma" }, "/lessons");
  await expect(page).toHaveURL(/\/practice\?tab=topics$/);
  // Bot xabarlaridagi manzillar (notify.appButton): hech biri bosh sahifaga tashlab yubormaydi
  for (const path of ["weekly/x", "mocks/x", "lessons/x", "offline/x", "quick/x", "billing", "messages"]) {
    await page.goto(`http://127.0.0.1:5190/${path}`);
    await expect(page.getByRole("navigation", { name: "Pastki menyu" })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/${path}$`));
  }
});
