import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, grantFree, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

/** 3 ta variantli savol (kalit a, b, c), nashr qilingan */
async function seed(request: APIRequestContext) {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Natija sinovi ${Date.now()}`;
  const { id } = await apiPost<{ id: string }>(request, "/admin/quick-tests", admin, {
    title,
    questionCount: 3,
    sections: [{ from: 1, to: 3, type: "choice", options: 4, points: 1 }],
  });
  const key = ["a", "b", "c"].map((v) => ({ t: "choice", v: [v] }));
  expect(
    (await request.put(`${API}/admin/quick-tests/${id}/key`, { headers: admin, data: { key } })).ok(),
  ).toBe(true);
  await request.post(`${API}/admin/quick-tests/${id}/pages`, {
    headers: { ...admin, "content-type": "image/png" },
    data: readFileSync("e2e/fixtures/quick-page1.png"),
  });
  expect((await request.post(`${API}/admin/quick-tests/${id}/publish`, { headers: admin })).ok()).toBe(true);
  return { admin, id };
}

async function submit(request: APIRequestContext, id: string, name: string, answers: string[]) {
  const phone = `99890${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
  const s = await createStudent(request, { fullName: name, phone });
  await grantFree(request, await adminHeaders(request), name);
  const a = await apiPost<{ id: string }>(request, `/quick-tests/${id}/start`, s.headers, {});
  for (const [i, value] of answers.entries())
    await request.put(`${API}/quick-attempts/${a.id}/answers/${i + 1}`, {
      headers: s.headers,
      data: { value },
    });
  await apiPost(request, `/quick-attempts/${a.id}/submit`, s.headers, {});
}

test("T-340: natijalar saralanadi, o'quvchi javob varaqasi ochiladi, savol statistikasi", async ({
  page,
  request,
}) => {
  const { id } = await seed(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const [best, worst] = [`Aziz N${stamp}`, `Bobur N${stamp}`];
  await submit(request, id, worst, ["a", "d", ""]);
  await submit(request, id, best, ["a", "b", "c"]);

  await loginAdmin(page, request, `tests/${id}`);
  await expect(page.getByRole("tab", { name: "Natijalar (2)" })).toHaveAttribute("aria-selected", "true");
  const rows = page.getByTestId("quick-result");
  await expect(rows.first()).toContainText(best);
  await page.getByRole("button", { name: "Topshirish vaqti" }).click();
  await expect(rows.first()).toContainText(worst);

  // Javob varaqasi: xato savolda kalit ko'rinadi
  await rows.first().getByRole("button").click();
  const sheet = page.getByRole("list", { name: `${worst}: javob varaqasi` });
  await expect(sheet.getByTestId("sheet-item")).toHaveCount(3);
  await expect(sheet.getByLabel("2-savol: xato")).toContainText("D · kalit B");
  await expect(sheet.getByLabel("3-savol: boʻsh")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-quick-results.png", fullPage: true });

  // Statistika: eng qiyin savol tepada, ko'p tanlangan xato variant
  await page
    .getByRole("group", { name: "Natija koʻrinishi" })
    .getByRole("button", { name: "Savollar" })
    .click();
  const items = page.getByTestId("quick-item");
  await expect(items).toHaveCount(3);
  await expect(items.first()).toContainText("2-savol");
  await expect(items.first()).toContainText("50%");
  await expect(items.first()).toContainText("Koʻp tanlangan xato: D (1 ta)");
  await page.getByRole("button", { name: "Savol tartibida" }).click();
  await expect(items.first()).toContainText("1-savol");
  await expect(items.first()).toContainText("100%");
  await page.screenshot({ path: "e2e/.results/admin-quick-stats.png", fullPage: true });
});
