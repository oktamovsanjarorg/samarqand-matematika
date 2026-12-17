import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("T-219, T-223, BR-G02, BR-G03: keldi/kelmadi/kechikdi, uy vazifasi va izoh; xabar o'quvchi va ota-onaga", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const names = [`Keldi Vazifa${stamp}`, `Kelmadi Vazifa${stamp}`];
  for (const fullName of names) await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=Vazifa${stamp}`, { headers: admin });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Vazifa ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  await loginAdmin(page, request, `attendance?group=${g.id}`);
  const sheet = page.getByTestId("attendance");
  const [came, absent] = names as [string, string];
  const status = (n: string) => sheet.getByRole("radiogroup", { name: n, exact: true });
  const homework = (n: string) => sheet.getByRole("radiogroup", { name: `${n}: uy vazifasi` });
  const note = (n: string) => sheet.getByRole("textbox", { name: `${n}: izoh` });
  // R-07: izoh maydoni faqat bosilganda ochiladi (24 kishilik guruhda sahifa qisqa)
  const row = (n: string) => sheet.getByTestId("attendance-row").filter({ hasText: n });

  // T-223: ustoz tartibi, "Sababli" yo'q
  await expect(status(came).getByRole("radio")).toHaveText(["Keldi", "Kelmadi", "Kechikdi"]);
  // Belgi qo'yilmaguncha qo'shimcha maydonlar yo'q
  await expect(homework(came)).toHaveCount(0);
  await expect(note(came)).toHaveCount(0);

  await status(came).getByRole("radio", { name: "Keldi" }).click();
  await homework(came).getByRole("radio", { name: "Chala" }).click();
  await expect(note(came)).toHaveCount(0);
  await row(came).getByRole("button", { name: "Izoh" }).click();
  await note(came).fill("2-misol qoldi");
  await status(absent).getByRole("radio", { name: "Kelmadi" }).click();
  // Kelmaganda uy vazifasi so'ralmaydi, faqat izoh (sababi)
  await expect(homework(absent)).toHaveCount(0);
  await row(absent).getByRole("button", { name: "Sababi" }).click();
  await note(absent).fill("Kasal");
  await page.screenshot({ path: "e2e/.results/admin-attendance-homework.png", fullPage: true });
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet).toContainText("Saqlandi. Oʻquvchilarga va ota-onalariga xabar boradi");

  await page.reload();
  await expect(homework(came).getByRole("radio", { name: "Chala" })).toHaveAttribute("aria-checked", "true");
  // Yozilgan izoh qayta ochilganda ko'rinib turadi
  await expect(note(came)).toHaveValue("2-misol qoldi");
  await expect(status(absent).getByRole("radio", { name: "Kelmadi" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(note(absent)).toHaveValue("Kasal");

  // Kechikdi ham kelgan hisoblanadi: uy vazifasi qoladi; kelmadi bo'lsa yo'qoladi
  await status(came).getByRole("radio", { name: "Kechikdi" }).click();
  await expect(homework(came).getByRole("radio", { name: "Chala" })).toHaveAttribute("aria-checked", "true");
  await status(came).getByRole("radio", { name: "Kelmadi" }).click();
  await expect(homework(came)).toHaveCount(0);
  await expect(note(came)).toHaveValue("2-misol qoldi");
});
