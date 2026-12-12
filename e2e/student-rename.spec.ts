import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { violations } from "./axe";
import { openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

test("T-379, T-381, BR-S01: qabul qilingan oʻquvchi ismini Profilda oʻzi tuzatadi, ustoz kartada tuzatadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = letters();
  const first = `Ismli Eski${stamp}`;
  const s = await createStudent(request, { fullName: first, phone: "998901113379" });
  const [row] = (await (
    await request.get(`${API}/admin/students?filter=all&q=Eski${stamp}`, { headers: admin })
  ).json()) as { id: string }[];
  await apiPost(request, `/admin/students/${row?.id}/accept`, admin, {});

  // O'quvchi: Profil → Ismni o'zgartirish
  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, "/profile");
  await page.getByRole("button", { name: "Ismni oʻzgartirish" }).click();
  const form = page.getByTestId("name-edit");
  const input = form.getByLabel("Ism va familiya");
  await expect(input).toHaveValue(first);
  await input.fill("Ismli");
  await expect(form.getByRole("button", { name: "Saqlash" })).toBeDisabled();
  await input.fill(`Ismli Yangi${stamp}`);
  expect(await violations(page, "ism tahriri")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/miniapp-rename.png", fullPage: true });
  await form.getByRole("button", { name: "Saqlash" }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByText(`Ismli Yangi${stamp}`)).toBeVisible();

  // Ustoz: kartada yangi ism; ism yonidagi qalam (T-381), Sozlamalar → Ism-familiya ham bor
  await loginAdmin(page, request, `students/${row?.id}`);
  await expect(page.getByTestId("student").getByRole("heading")).toHaveText(`Ismli Yangi${stamp}`);
  await page.getByRole("button", { name: "Ismni tahrirlash" }).click();
  const edit = page.getByTestId("name-edit");
  await edit.getByLabel("Ism va familiya").fill(`Ismli Ustozdan${stamp}`);
  await page.screenshot({ path: "e2e/.results/admin-rename.png", fullPage: true });
  await edit.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.getByTestId("student").getByRole("heading")).toHaveText(`Ismli Ustozdan${stamp}`);
});
