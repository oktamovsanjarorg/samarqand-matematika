import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin, requestParentLink } from "./api";
import { E2E_PREFIX } from "./telegram";

const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

test("T-301: Ota-onalar va Guruhlarda qidiruv: ism tartibi va apostrof farq qilmaydi", async ({
  page,
  request,
}) => {
  const tag = letters();
  const admin = await adminHeaders(request);
  const [g1, g2] = [`${E2E_PREFIX}Qidir Gʻalaba ${tag}`, `${E2E_PREFIX}Qidir Boshqa ${tag}`];
  await apiPost(request, "/admin/groups", admin, { name: g1, schedule: null });
  await apiPost(request, "/admin/groups", admin, { name: g2, schedule: null });
  const child = `Qidiruv Bola${tag}`;
  const s = await createStudent(request, { fullName: child });
  await requestParentLink(request, s.tg, `99893${String(Date.now()).slice(-7)}`);

  await loginAdmin(page, request, "groups");
  const search = page.getByLabel("Qidirish");
  await search.fill(`g'alaba ${tag}`);
  await expect(page.getByTestId("group").filter({ hasText: g1 })).toBeVisible();
  await expect(page.getByTestId("group").filter({ hasText: g2 })).toHaveCount(0);
  await search.fill(`yoq-${tag}`);
  await expect(page.getByText("Qidiruv boʻyicha topilmadi")).toBeVisible();

  await page.goto("http://127.0.0.1:5191/admin/parents");
  // Guruhlar sahifasining qidiruv maydoni hali turgan bo'lishi mumkin: avval yangi sahifa ochilsin
  await expect(page.getByRole("heading", { name: "Ota-onalar", level: 1 })).toBeVisible();
  await expect(page.getByTestId("parent-link").first()).toBeVisible();
  await page.getByLabel("Qidirish").fill(`bola${tag} qidiruv`);
  const links = page.getByTestId("parent-link");
  await expect(links).toHaveCount(1);
  await expect(links.first()).toContainText(child);
  await page.screenshot({ path: "e2e/.results/admin-search-parents.png", fullPage: true });
});
