import { expect, test, type APIRequestContext } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
const human = (d: string) => d.split("-").reverse().slice(0, 2).join(".");

/** Guruh, bitta o'quvchi va bugungi "Kelmadi" belgisi */
async function setup(request: APIRequestContext) {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const fullName = `Katak Tahrir${stamp}`;
  await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(fullName)}`, {
    headers: admin,
  });
  const [userId] = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const name = `${E2E_PREFIX}Katak ${stamp}`;
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name, schedule: null });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: [userId] });
  const date = today();
  const put = await request.put(`${API}/admin/groups/${g.id}/attendance`, {
    headers: admin,
    data: { date, marks: [{ userId, status: "ABSENT" }] },
  });
  expect(put.ok()).toBe(true);

  const serverStatus = async () => {
    const r = await request.get(`${API}/admin/groups/${g.id}/attendance?date=${date}`, { headers: admin });
    return ((await r.json()) as { rows: { status: string | null }[] }).rows[0]?.status;
  };

  return { admin, fullName, userId, name, g, date, serverStatus };
}

test("Oylik jadvalda katak shu yerning oʻzida tahrirlanadi; guruh tanlovi chapda", async ({
  page,
  request,
}) => {
  const { admin, fullName, userId, name, g, date, serverStatus } = await setup(request);
  await loginAdmin(page, request, `stats?bolim=davomat&group=${g.id}`);
  const report = page.getByLabel("Oylik davomat");
  const row = report.getByTestId("month-row").filter({ hasText: fullName });
  const cell = row.getByRole("button", { name: `${fullName}, ${human(date)}: Kelmadi` });
  await expect(cell).toHaveAttribute("data-cell", "miss");
  // Jami sonlar: keldi 0, kelmadi 1, kechikdi 0
  await expect(row).toHaveText(/010$/);

  // Bir marta bosish holatni aylantiradi: kelmadi → kechikdi (jadval va jami sonlar darhol, server esa
  // "Saqlash" bosilguncha o'zgarmaydi)
  await cell.click();
  await expect(row.getByRole("button", { name: /: Kechikdi$/ })).toHaveAttribute("data-cell", "half");
  await expect(row).toHaveText(/001$/);
  const bar = page.getByTestId("month-save-bar");
  await expect(bar).toContainText("1 ta oʻzgarish");
  expect(await serverStatus()).toBe("ABSENT");
  await bar.getByRole("button", { name: /Saqlash/ }).click();
  await expect(page.getByTestId("month-saved")).toBeVisible();
  await expect(bar).toHaveCount(0);
  await expect.poll(serverStatus).toBe("LATE");

  // Tez ketma-ket bosish: oxirgi holat qoralamada, saqlangach serverda (kechikdi → keldi → kelmadi → kechikdi)
  const late = row.getByRole("button", { name: /: Kechikdi$/ });
  await late.click();
  await row.getByRole("button", { name: /: Keldi$/ }).click();
  await row.getByRole("button", { name: /: Kelmadi$/ }).click();
  await expect(row.getByRole("button", { name: /: Kechikdi$/ })).toHaveAttribute("data-cell", "half");
  // Boshlang'ich holat (kechikdi) bilan bir xil: o'zgarish qolmadi, panel yo'q
  await expect(bar).toHaveCount(0);

  await page.screenshot({ path: "e2e/.results/admin-attendance-cycle-colors.png" });

  // O'ng tugma menyu: bugun xabar boradi; Esc yopadi
  const menu = page.getByTestId("mark-menu");
  await row.getByRole("button", { name: /: Kechikdi$/ }).click({ button: "right" });
  await expect(menu).toContainText("Oʻquvchi va ota-onasiga xabar boradi");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  // Belgini olib tashlash menyuda
  await row.getByRole("button", { name: /: Kechikdi$/ }).click({ button: "right" });
  await menu.getByRole("button", { name: "Belgini olib tashlash" }).click();
  await expect(row.getByRole("button", { name: /: Belgi yoʻq$/ })).toHaveAttribute("data-cell", "none");
  await bar.getByRole("button", { name: /Saqlash/ }).click();
  await expect(bar).toHaveCount(0);
  await expect.poll(serverStatus).toBeNull();

  // Telefonda guruhlar chiplar qatorida, sahifa yon tomonga kengaymaydi
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.screenshot({ path: "e2e/.results/admin-attendance-inline-mobile.png", fullPage: true });

  // Kompyuterda guruhlar chap tomonda ustun bo'lib turadi, jadval o'ngda
  await page.setViewportSize({ width: 1440, height: 900 });
  const rail = page.getByRole("group", { name: "Guruh" });
  const railBox = await rail.boundingBox();
  const reportBox = await report.boundingBox();
  expect(railBox && reportBox && railBox.x + railBox.width <= reportBox.x).toBe(true);
  await expect(rail.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  // Kunning yagona belgisi olib tashlansa ustun ham yo'qoladi (jadvalda faqat belgilangan kunlar). Qaytaramiz:
  // kompyuterda menyu katak yonida ochiladi
  await request.put(`${API}/admin/groups/${g.id}/attendance`, {
    headers: admin,
    data: { date, marks: [{ userId, status: "PRESENT" }] },
  });
  await page.reload();
  await expect(row.getByRole("button", { name: /: Keldi$/ })).toHaveAttribute("data-cell", "full");
  await page.screenshot({ path: "e2e/.results/admin-attendance-inline-desktop.png" });
});
