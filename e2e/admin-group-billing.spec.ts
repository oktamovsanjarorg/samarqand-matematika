import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const stamp = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

test("t1218: guruh toʻlov turi tanlanadi; kalendar oyda muddat shu sanaga tushadi; oddiy guruhda sana tahrirlanadi", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const admin = await adminHeaders(request);
  const s = stamp();
  const plan = await apiPost<{ id: string }>(request, "/admin/plans", admin, {
    name: `${E2E_PREFIX}Tur ${s}`,
    priceUzs: 150_000,
    durationDays: 30,
  });
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: `${E2E_PREFIX}Tur ${s}` });
  const names = [`Anvar Kalendar${s}`, `Bobur Oddiy${s}`];
  for (const fullName of names) await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${s}`, { headers: admin });
  const rows = (await found.json()) as { id: string; fullName: string }[];
  const idOf = (n: string) => rows.find((r) => r.fullName === n)?.id ?? "";
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: rows.map((r) => r.id) });

  // Guruh sozlamasi: kalendar oy, har oyning 10-sanasigacha
  await loginAdmin(page, request, `groups/${g.id}?bolim=sozlash`);
  const block = page.getByTestId("group-billing");
  await block.getByRole("button", { name: "Kalendar oy" }).click();
  await block.getByLabel(/Har oyning nechanchi sanasigacha/).fill("10");
  await page.screenshot({ path: "e2e/.results/admin-group-billing.png", fullPage: true });
  await block.getByRole("button", { name: "Saqlash" }).click();
  await expect(block.getByRole("button", { name: "Saqlandi" })).toBeVisible();

  // Naqd oynasi yoziladigan sanani koʻrsatadi (BR-B13)
  const card = `http://127.0.0.1:5191/admin/students/${idOf(names[0] ?? "")}?tab=billing`;
  await page.goto(card);
  await page.getByRole("button", { name: "Toʻlov kiritish" }).click();
  const form = page.getByRole("dialog", { name: "Naqd toʻlov" });
  await form.getByRole("button", { name: `${E2E_PREFIX}Tur ${s} · 30 kun` }).click();
  await expect(form.getByTestId("cash-extends-to")).toContainText(/Obuna 10\.\d{2}\.\d{4} gacha/);
  await expect(form.getByLabel("Olingan summa, soʻm")).toHaveValue(/^\d{4,6}$/);
  await page.screenshot({ path: "e2e/.results/admin-cash-calendar.png", fullPage: true });

  // Kalendar guruhda naqd toʻlov: muddat 10-sanaga tushadi, kartada sana tahriri yoʻq
  const cash = (id: string) =>
    request.post(`${API}/admin/students/${id}/cash-payments`, { headers: admin, data: { planId: plan.id } });
  expect((await cash(idOf(names[0] ?? ""))).ok()).toBe(true);
  await page.goto(card);
  await expect(page.getByTestId("billing-summary")).toContainText(/^Toʻlangan10\.\d{2}\.\d{4} gacha/);
  await expect(page.getByRole("button", { name: "Toʻlangan sanani oʻzgartirish" })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-student-calendar.png", fullPage: true });

  // Oddiy guruh (standart): to'lagan sanadan +30 kun; sanani sabab bilan tahrirlash
  await apiPost(request, "/admin/groups", admin, { name: `${E2E_PREFIX}Oddiy ${s}` }).then(async (o) => {
    const id = (o as { id: string }).id;
    await apiPost(request, `/admin/groups/${id}/students`, admin, { userIds: [idOf(names[1] ?? "")] });
  });
  expect((await cash(idOf(names[1] ?? ""))).ok()).toBe(true);
  await page.goto(`http://127.0.0.1:5191/admin/students/${idOf(names[1] ?? "")}?tab=billing`);
  await page.getByRole("button", { name: "Toʻlangan sanani oʻzgartirish" }).click();
  const sheet = page.getByRole("dialog", { name: "Toʻlangan sanani oʻzgartirish" });
  await sheet.getByLabel("Qaysi sanagacha toʻlangan").fill("2027-03-05");
  await expect(sheet.getByRole("button", { name: "Saqlash" })).toBeDisabled();
  await sheet.getByLabel("Sabab").fill("Ikki hafta taʼtil");
  await page.screenshot({ path: "e2e/.results/admin-student-paid-until.png", fullPage: true });
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.getByTestId("billing-summary")).toContainText("05.03.2027 gacha");
});
