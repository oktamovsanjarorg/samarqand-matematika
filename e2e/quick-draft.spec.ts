import { readFileSync } from "node:fs";
import { PrismaClient } from "@samarqand/db";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, grantFree, loginAdmin } from "./api";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const PNG = "e2e/fixtures/quick-page1.png";

async function seed(request: APIRequestContext, draftRequired: boolean) {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Qoralama ${Date.now()}`;
  const { id } = await apiPost<{ id: string }>(request, "/admin/quick-tests", admin, {
    title,
    questionCount: 3,
    draftRequired,
    sections: [{ title: "Test", from: 1, to: 3, type: "choice", options: 4, points: 1 }],
  });
  const key = ["a", "b", "c"].map((v) => ({ t: "choice", v: [v] }));
  await request.put(`${API}/admin/quick-tests/${id}/key`, { headers: admin, data: { key } });
  await request.post(`${API}/admin/quick-tests/${id}/pages`, {
    headers: { ...admin, "content-type": "image/png" },
    data: readFileSync(PNG),
  });
  expect((await request.post(`${API}/admin/quick-tests/${id}/publish`, { headers: admin })).ok()).toBe(true);
  return { admin, id, title };
}

/** AI chaqiruvi testda soxta: tayyor xulosani bazaga yozamiz (provayder e2e'da o'chiq) */
async function seedReview(testId: string) {
  const prisma = new PrismaClient();
  try {
    const a = await prisma.quickAttempt.findFirstOrThrow({ where: { testId } });
    await prisma.quickDraftReview.upsert({
      where: { attemptId: a.id },
      update: {},
      create: {
        attemptId: a.id,
        status: "DONE",
        tries: 1,
        provider: "test",
        flagged: 1,
        verdict: {
          summary: "1-savolda yechim bor, 2-savolda yoʻq.",
          questions: [
            { q: 1, verdict: "METHOD_OK", answerFollows: true, mistake: "", note: "Yoʻl toʻgʻri." },
            {
              q: 2,
              verdict: "NO_WORK",
              answerFollows: false,
              mistake: "",
              note: "Qoralamada yechim topilmadi.",
            },
          ],
        },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

test("T-404: o'quvchi qoralama yuklaydi, AI xulosasi ustoz varaqasida rasm yonida, rozi emasman belgisi", async ({
  page,
  request,
}) => {
  const { admin, id, title } = await seed(request, false);
  const s = await createStudent(request, { fullName: "Qoralama Oquvchi", phone: "998901113411" });
  await grantFree(request, admin, "Qoralama Oquvchi");

  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, `/quick/${id}`);
  await page.getByRole("button", { name: "Boshlash" }).click();
  await page.getByRole("radio", { name: "1-savol: A" }).click();
  await page.getByRole("radio", { name: "2-savol: B" }).click();

  // Bir nechta rasm bir vaqtda (galereya), keyin bittasi o'chiriladi
  const draft = page.getByTestId("draft-photos");
  await expect(page.getByText("Qoralama (0/10)")).toBeVisible();
  await page.getByLabel("Qoralamani galereyadan tanlash").setInputFiles([PNG, PNG]);
  await expect(draft.getByTestId("photo")).toHaveCount(2);
  await page.getByRole("button", { name: "2-rasmni oʻchirish" }).click();
  await expect(draft.getByTestId("photo")).toHaveCount(1);
  await page.getByLabel("Qoralamani suratga olish").setInputFiles(PNG);
  await expect(draft.getByTestId("photo")).toHaveCount(2);
  await page.screenshot({ path: "e2e/.results/quick-draft-runner.png", fullPage: true });

  await page.getByRole("button", { name: /^Topshirish/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByTestId("submit-hint")).toHaveCount(0); // rasm bor, eslatma kerak emas
  await dialog.getByRole("button", { name: "Topshirish", exact: true }).click();
  await expect(page.getByTestId("quick-score")).toBeVisible();
  // BR-W05: o'quvchi natijasida AI shubhasi yo'q
  await expect(page.getByText("yechimdan kelib chiqmaydi")).toHaveCount(0);

  await seedReview(id);

  await loginAdmin(page, request, `tests/${id}`);
  await page.getByTestId("quick-result").first().getByRole("button").click();
  const panel = page.getByTestId("draft-panel");
  await expect(panel).toContainText("Qoralama (2 ta rasm)");
  await expect(panel.getByTestId("draft-photos").getByRole("img")).toHaveCount(2);
  await expect(panel.getByTestId("draft-q")).toHaveCount(2);
  await expect(panel.getByTestId("draft-q").nth(1)).toContainText("Qoralamada yechim yoʻq");
  await expect(panel.getByTestId("draft-q").nth(1)).toContainText("javob yechimdan kelib chiqmaydi");
  await expect(panel.getByTestId("draft-flagged")).toContainText("1 ta");
  await page.screenshot({ path: "e2e/.results/quick-draft-admin.png", fullPage: true });

  const disagree = panel.getByLabel("AI xulosasiga rozi emasman");
  await disagree.click();
  await expect(disagree).toBeChecked();
  await page.reload();
  await page.getByTestId("quick-result").first().getByRole("button").click();
  await expect(page.getByTestId("draft-panel").getByLabel("AI xulosasiga rozi emasman")).toBeChecked();
  expect(title).toBeTruthy();
});

test("T-404: majburiy qoralama — rasmsiz topshirib bo'lmaydi; ixtiyoriy testda eslatma ko'rinadi", async ({
  page,
  request,
}) => {
  const required = await seed(request, true);
  const s = await createStudent(request, { fullName: "Majburiy Oquvchi", phone: "998901113412" });
  await grantFree(request, required.admin, "Majburiy Oquvchi");
  await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" }, `/quick/${required.id}`);
  await page.getByRole("button", { name: "Boshlash" }).click();
  await expect(page.getByTestId("draft-photos")).toContainText("majburiy");
  await page.getByRole("button", { name: /^Topshirish/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Qoralamangiz rasmini yuklang");
  await expect(dialog.getByRole("button", { name: "Topshirish", exact: true })).toBeDisabled();
  await page.screenshot({ path: "e2e/.results/quick-draft-required.png" });
  await dialog.getByRole("button", { name: "Qaytish", exact: true }).click();
  await page.getByLabel("Qoralamani galereyadan tanlash").setInputFiles(PNG);
  await expect(page.getByTestId("draft-photos").getByTestId("photo")).toHaveCount(1);
  await page.getByRole("button", { name: /^Topshirish/ }).click();
  await expect(dialog.getByRole("button", { name: "Topshirish", exact: true })).toBeEnabled();

  const optional = await seed(request, false);
  const s2 = await createStudent(request, { fullName: "Ixtiyoriy Oquvchi", phone: "998901113413" });
  await grantFree(request, optional.admin, "Ixtiyoriy Oquvchi");
  await openAsTelegram(page, { id: s2.tg, first_name: "Oquvchi2" }, `/quick/${optional.id}`);
  await page.getByRole("button", { name: "Boshlash" }).click();
  await page.getByRole("button", { name: /^Topshirish/ }).click();
  await expect(page.getByRole("dialog").getByTestId("submit-hint")).toContainText("Qoralamangizni yuklang");
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Topshirish", exact: true }),
  ).toBeEnabled();
});
