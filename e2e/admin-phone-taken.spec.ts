import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
const phone9 = () => `96${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;

test("T-247, BR-S07: band raqam: egasini guruhga qo'shish yoki raqamni ota-onaniki deb saqlash", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = letters();
  const phone = phone9();
  const group = `${E2E_PREFIX}Band ${stamp}`;
  await apiPost(request, "/admin/groups", admin, { name: group });
  // Botdan o'zi kirgan, hali qabul qilinmagan o'quvchi
  const owner = `Botdan Keldi${stamp}`;
  await createStudent(request, { groupless: true, fullName: owner, phone: `998${phone}` });

  await loginAdmin(page, request, "students");
  await page.getByRole("button", { name: "Oʻquvchi qoʻshish" }).click();
  const form = page.getByTestId("manual-add");
  await form.getByRole("button", { name: group }).click();
  const name = form.getByLabel("Ism familiya");
  const tel = form.getByLabel("Telefon (ixtiyoriy)");
  const added = form.getByTestId("manual-added");
  const taken = form.getByTestId("phone-taken");

  // O'sha o'quvchining o'zi: uni shu guruhga qo'shamiz (qabul ham bo'ladi)
  await name.fill(`Botdan Keldi${stamp}`);
  await tel.fill(phone);
  await name.press("Enter");
  await expect(taken).toContainText(`Bu raqam bilan oʻquvchi bor: ${owner} (guruhsiz, qabul qilinmagan)`);
  await page.screenshot({ path: "e2e/.results/admin-phone-taken.png", fullPage: true });
  await taken.getByRole("button", { name: `${owner}ni shu guruhga qoʻshish` }).click();
  await expect(added).toContainText(`${owner} qoʻshildi`);
  await expect(taken).toHaveCount(0);

  // Aka-uka: boshqa bola, raqam ota-onaniki
  const sibling = `Ukasi Keldi${stamp}`;
  await name.fill(sibling);
  await tel.fill(phone);
  await name.press("Enter");
  await expect(taken).toContainText(`(${group})`);
  await taken.getByRole("button", { name: "Boshqa bola: raqam ota-onaniki" }).click();
  await expect(added).toContainText(`${sibling} qoʻshildi`);

  await page.keyboard.press("Escape");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(`Keldi${stamp}`);
  await expect(page.getByTestId("student")).toHaveCount(2);
});
