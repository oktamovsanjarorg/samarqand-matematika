import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, grantFree } from "./api";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";

/** Haqiqiy holatga o'xshash: nashr qilingan kurs (bepul va yopiq dars, mavzu testi) va ochiq tez test */
async function seed(request: APIRequestContext) {
  const admin = await adminHeaders(request);
  const course = await apiPost<{ id: string }>(request, "/admin/courses", admin, {
    title: `${E2E_PREFIX}Algebra ${Date.now()}`,
    isPublished: true,
  });
  const topic = await apiPost<{ id: string }>(request, `/admin/courses/${course.id}/topics`, admin, {
    title: "Kasrlar",
  });
  for (const [title, isFree] of [
    ["Kasr nima", true],
    ["Kasrlarni qoʻshish", false],
  ] as const)
    await apiPost(request, `/admin/topics/${topic.id}/lessons`, admin, { title, isPublished: true, isFree });
  await apiPost(request, `/admin/topics/${topic.id}/questions`, admin, {
    type: "NUMERIC",
    text: "$\\frac{1}{2}+\\frac{1}{4}$ = ?",
    answer: { value: "3/4" },
    isPublished: true,
  });
  const { id } = await apiPost<{ id: string }>(request, "/admin/quick-tests", admin, {
    title: `${E2E_PREFIX}Kasrlar sinovi`,
    questionCount: 2,
    durationMin: 15,
    sections: [{ title: "", from: 1, to: 2, type: "choice", options: 4, points: 1 }],
  });
  await request.put(`${API}/admin/quick-tests/${id}/key`, {
    headers: admin,
    data: {
      key: [
        { t: "choice", v: ["a"] },
        { t: "choice", v: ["b"] },
      ],
    },
  });
  await request.post(`${API}/admin/quick-tests/${id}/pages`, {
    headers: { ...admin, "content-type": "image/png" },
    data: readFileSync("e2e/fixtures/quick-page1.png"),
  });
  return { admin, quickId: id };
}

test("T-344, T-345, R-03: o'quvchi ilovasi: Bugun, Mashq, Natijalar, AI yordamchi, Profil", async ({
  page,
  request,
}) => {
  const { admin, quickId } = await seed(request);
  const s = await createStudent(request, { fullName: "Dizayn Oquvchi", phone: "998901113344" });
  await grantFree(request, admin, "Dizayn Oquvchi");
  expect((await request.post(`${API}/admin/quick-tests/${quickId}/publish`, { headers: admin })).ok()).toBe(
    true,
  );

  await page.setViewportSize({ width: 390, height: 2000 });
  await openAsTelegram(page, { id: s.tg, first_name: "Dizayn" }, "/");
  await expect(page.getByTestId("hero")).toContainText("Salom, Dizayn");
  // Tepada bitta asosiy harakat: ochiq tez test
  await expect(page.getByTestId("next-test")).toContainText("Boshlash");
  const nav = page.getByRole("navigation", { name: "Pastki menyu" });
  await expect(nav.getByRole("link")).toHaveText(["Bugun", "Mashq", "Natijalar", "AI yordamchi", "Profil"]);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: "e2e/.results/look-home.png" });
  await nav.getByRole("link", { name: "Mashq" }).click();
  await page.screenshot({ path: "e2e/.results/look-practice.png" });
  await page.getByRole("tab", { name: "Mavzular" }).click();
  await expect(page.getByTestId("topic").first()).toBeVisible();
  await page.screenshot({ path: "e2e/.results/look-lessons.png" });
  await nav.getByRole("link", { name: "Natijalar" }).click();
  await expect(page.getByRole("heading", { name: "Natijalar" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/look-results.png" });
  await nav.getByRole("link", { name: "Profil" }).click();
  // R-04: hali yutuq yo'q: blok chiqmaydi
  await expect(page.getByTestId("family")).toBeVisible();
  await expect(page.getByTestId("progress")).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/look-profile.png" });
});
