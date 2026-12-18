import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, internal, requestParentLink } from "./api";
import { violations } from "./axe";
import { openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const stamp = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

test("T-360, BR-X01, BR-X03: ota-ona ustozga yozadi, javob ilovada xodim ismisiz chiqadi", async ({
  page,
  request,
}) => {
  const name = `Xat Farzand${stamp()}`;
  const s = await createStudent(request, { fullName: name, phone: "998901112261" });
  const parent = await requestParentLink(request, s.tg, "998901112262");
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

  await openAsTelegram(page, { id: parent.id, first_name: "Ota" });
  await page.getByRole("link", { name: "Ustoz", exact: true }).click();
  await page.getByRole("button", { name: "Oʻqishi haqida savol" }).click();
  await expect(page.getByLabel("Ustozga xabar")).toHaveValue(/farzandimning/);
  await page.getByLabel("Ustozga xabar").fill("Farzandim darsga qatnashyaptimi?");
  await page.getByRole("button", { name: "Yuborish", exact: true }).click();
  const log = page.getByTestId("messages");
  await expect(log).toContainText("Farzandim darsga qatnashyaptimi?");
  await expect(page.getByLabel("Ustozga xabar")).toHaveValue("");

  // Botga yozilgani ham shu suhbatda; ustoz javobi sahifa yangilanmasdan chiqadi
  await request.post(`${API}/internal/message`, {
    headers: internal(),
    data: { from: parent, text: "Botdan yozdim" },
  });
  const rows = (await (
    await request.get(`${API}/admin/messages?q=${encodeURIComponent(name)}`, { headers: h })
  ).json()) as { userId: string; waiting: number }[];
  expect(rows[0]?.waiting).toBe(2);
  await apiPost(request, `/admin/messages/${rows[0]?.userId}`, h, { text: "Ha, har kuni keladi" });
  await expect(log).toContainText("Ha, har kuni keladi", { timeout: 15_000 });
  await expect(log).toContainText("Botdan yozdim");
  await expect(log).toContainText(/Ustoz: Ha, har kuni keladi\d\d:\d\d/);
  await page.screenshot({ path: "e2e/.results/miniapp-messages-parent.png" });
  expect(await violations(page, "/messages")).toEqual([]);
});

test("T-360: o'quvchi Profildan ustozga yozadi; bot tugmasi suhbatni ochadi", async ({ page, request }) => {
  const s = await createStudent(request, { fullName: `Xat Oquvchi${stamp()}`, phone: "998901112263" });
  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, "/profile");
  await page.getByRole("button", { name: /Ustozga yozish/ }).click();
  await expect(page).toHaveURL(/\/messages$/);
  await page.screenshot({ path: "e2e/.results/miniapp-messages-empty.png" });
  for (let i = 1; i <= 12; i++) await apiPost(request, "/me/messages", s.headers, { text: `Savol ${i}` });
  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, "/messages");
  // Suhbat oxiridan ochiladi va yozish maydoni xabarni yopmaydi
  const last = page.getByText("Savol 12", { exact: true });
  await expect(last).toBeInViewport();
  const a = await last.boundingBox();
  const b = await page.getByLabel("Ustozga xabar").boundingBox();
  expect((a?.y ?? 0) + (a?.height ?? 0)).toBeLessThanOrEqual(b?.y ?? 0);
  await page.screenshot({ path: "e2e/.results/miniapp-messages-student.png" });
});
