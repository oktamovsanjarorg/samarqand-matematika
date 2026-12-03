import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("T-242, T-245, BR-G03: bugun ogohlantirish yo'q; eski kun xabarsiz saqlanadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const fullName = `Jim Belgi${stamp}`;
  await createStudent(request, { fullName });
  const found = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(fullName)}`, {
    headers: admin,
  });
  const ids = ((await found.json()) as { id: string }[]).map((s) => s.id);
  const g = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: `${E2E_PREFIX}Eski ${stamp}`,
  });
  await apiPost(request, `/admin/groups/${g.id}/students`, admin, { userIds: ids });

  await loginAdmin(page, request, `attendance?group=${g.id}`);
  const sheet = page.getByTestId("attendance");
  const status = sheet.getByRole("radiogroup", { name: fullName, exact: true });
  await expect(status).toBeVisible();
  await expect(sheet.getByTestId("attendance-silent")).toHaveCount(0);

  await sheet.getByLabel("Sana", { exact: true }).fill("2026-11-02");
  await expect(sheet.getByTestId("attendance-silent")).toHaveText(
    "Eski sana: belgilar oʻquvchi va ota-onalarga xabar qilinmaydi",
  );
  // T-245: bugun qo'shilgan o'quvchi eski kunda "Keyin qo'shilgan", "Qolganlar keldi" uni belgilamaydi
  await expect(sheet.getByTestId("attendance-row")).toContainText("Keyin qoʻshilgan");
  await sheet.getByRole("button", { name: "Qolganlar keldi" }).click();
  await expect(status.getByRole("radio", { name: "Keldi" })).toHaveAttribute("aria-checked", "false");
  await status.getByRole("radio", { name: "Kelmadi" }).click();
  await sheet.getByRole("button", { name: "Saqlash" }).click();
  await expect(sheet.getByText("Saqlandi", { exact: true })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-attendance-silent.png", fullPage: true });
});
