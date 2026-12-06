import { expect, test } from "@playwright/test";
import { createStudent, internal, loginAdmin, requestParentLink } from "./api";
import { newTgId } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

test("T-298: «Hammasi»da /start bosgan va ota-ona ham koʻrinadi; «Toʻlagan» filtri", async ({
  page,
  request,
}) => {
  const tag = letters();
  // Faqat botda /start bosgan: Mini App ochilmagan
  const starter = `Startchi${tag}`;
  await request.post(`${API}/internal/user-seen`, {
    headers: internal(),
    data: { from: { id: newTgId(), first_name: starter } },
  });
  // Ota-ona: farzandi bilan ulanish so'rovi
  const child = `Farzand Bola${tag}`;
  const s = await createStudent(request, { fullName: child });
  const parentPhone = `99893${String(Date.now()).slice(-7)}`;
  await requestParentLink(request, s.tg, parentPhone);

  await loginAdmin(page, request, "students");
  await expect(page.getByRole("tab", { name: "Toʻlagan" })).toBeVisible();
  const search = page.getByPlaceholder("Ism, username yoki telefon");
  await search.fill(starter);
  const row = page.getByTestId("student").filter({ hasText: starter });
  await expect(row).toBeVisible();
  await expect(row.getByTestId("student-tags").getByText("botda")).toHaveAttribute("data-step", "ok");

  await search.fill(parentPhone.slice(-7));
  const parent = page.locator('[data-role="parent"]');
  await expect(parent).toContainText("ota-ona");
  await expect(parent).toContainText(`Farzandi: ${child}`);
  await expect(page.getByText(/ta ota-ona/)).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-students-all.png", fullPage: true });

  await page.getByRole("tab", { name: "Toʻlagan" }).click();
  await expect(page.locator('[data-role="parent"]')).toHaveCount(0);
});
