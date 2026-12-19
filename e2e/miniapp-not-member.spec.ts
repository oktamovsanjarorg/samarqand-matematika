import { expect, test } from "@playwright/test";
import { createStudent, joinGroup } from "./api";
import { violations } from "./axe";
import { openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";

/** Guruhsizga yopiq endpoint'lar (prod kodidan: oldin hammasi 200 edi) */
const CLOSED = [
  "/me/school",
  "/me/stats",
  "/me/progress",
  "/me/recommendations",
  "/billing",
  "/courses",
  "/weekly",
  "/mocks",
  "/quick-tests",
  "/tutor/chats",
  "/me/parent-invite",
];

test("t1218: guruhsiz o'quvchi — bitta ekran, server hamma narsani yopadi; guruhga qo'shilgach ochiladi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, {
    fullName: "Guruhsiz Bola",
    phone: "998901112801",
    groupless: true,
  });

  // Server darajasida: 403 NOT_MEMBER, ochiq qolganlar ishlaydi
  for (const path of CLOSED) {
    const res = await request.get(`${API}${path}`, { headers: s.headers });
    expect([path, res.status(), ((await res.json()) as { code: string }).code]).toEqual([
      path,
      403,
      "NOT_MEMBER",
    ]);
  }
  expect((await request.get(`${API}/me/profile`, { headers: s.headers })).status()).toBe(200);
  expect((await request.get(`${API}/me/messages`, { headers: s.headers })).status()).toBe(200);

  // Ilova: pastki menyu va testlar yo'q, faqat tushuntirish va ustozga yozish
  await openAsTelegram(page, { id: s.tg, first_name: "Guruhsiz" });
  const gate = page.getByTestId("not-member");
  await expect(gate).toContainText("Siz hali guruhga qoʻshilmagansiz");
  await expect(gate).toContainText("Ustoz tasdiqlashini kuting");
  await expect(page.getByRole("link", { name: "AI yordamchi" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Natijalar" })).toHaveCount(0);
  await expect(page.getByLabel("Ustozga xabar")).toBeVisible();
  expect(await violations(page, "not-member")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/not-member.png" });

  // Ustozga yozish ishlaydi
  await page.getByLabel("Ustozga xabar").fill("Assalomu alaykum, guruhga qoʻshing");
  await page.getByRole("button", { name: "Yuborish", exact: true }).click();
  await expect(page.getByTestId("messages")).toContainText("guruhga qoʻshing");

  // Ustoz guruhga qo'shdi: hammasi ochiladi
  await joinGroup(s.tg);
  for (const path of ["/me/school", "/me/stats", "/courses", "/weekly"]) {
    const res = await request.get(`${API}${path}`, { headers: s.headers });
    expect([path, res.status()]).toEqual([path, 200]);
  }
  await page.reload();
  await expect(page.getByTestId("not-member")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Natijalar" })).toBeVisible();
});
