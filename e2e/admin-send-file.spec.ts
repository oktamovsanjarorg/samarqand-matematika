import { readFile } from "node:fs/promises";
import { expect, test, type Download, type Page } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

/** T-389: PDF tugmasi: fayl yuklanadi, botga xuddi shu nom bilan ketadi, pdf.js uni o'qiy oladi */
async function clickPdf(page: Page, button: ReturnType<Page["getByRole"]>) {
  const [dl, sent] = await Promise.all([
    page.waitForEvent("download"),
    page.waitForRequest((r) => r.url().includes("/api/admin/me/file?name=") && r.method() === "POST"),
    button.click(),
  ]);
  expect(dl.suggestedFilename()).toMatch(/\.pdf$/);
  expect(decodeURIComponent(new URL(sent.url()).searchParams.get("name") ?? "")).toBe(dl.suggestedFilename());
  // Botga ketgan va yuklangan fayl bitta Blob: baytlarini yuklangan fayldan tekshiramiz
  expect((await readFile((await dl.path()) ?? "")).subarray(0, 5).toString()).toBe("%PDF-");
  return dl;
}

async function pdfPages(dl: Download): Promise<number> {
  const { getDocument } = await import("../apps/admin/node_modules/pdfjs-dist/legacy/build/pdf.mjs");
  const data = new Uint8Array(await readFile((await dl.path()) ?? ""));
  return (await getDocument({ data }).promise).numPages;
}

test("T-389: natija PDF qilib yuklanadi va botga yuboriladi (offline test, chop etish sahifasi, ro'yxatlar)", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Pdf ${Date.now()}`;
  const student = `Pdf Oquvchi${String(Date.now())
    .slice(-6)
    .replace(/\d/g, (d) => "abcdefghij"[Number(d)] ?? "")}`;
  await createStudent(request, { fullName: student });
  const rows = Array.from({ length: 60 }, (_, i) => `Oquvchi ${i + 1};1;${i % 2};0`);
  const body = [`${student};1;1;1`, ...rows].join("\n");
  const t = await apiPost<{ id: string }>(request, "/admin/offline-tests", admin, {
    title,
    date: "2026-12-13",
    csv: `Ism;Q1;Q2;Q3\n${body}\n`,
    sections: [{ title: "Algebra", questions: [1, 2] }],
  });
  await loginAdmin(page, request, `offline/${t.id}`);
  await page.getByRole("button", { name: "Excel, PDF, chop etish" }).click();
  const dl = await clickPdf(page, page.getByRole("button", { name: "PDF qilib yuklab olish" }).first());
  expect(await pdfPages(dl)).toBeGreaterThanOrEqual(2);
  await dl.saveAs("e2e/.results/offline-natija.pdf");
  await expect(page.getByTestId("notice")).toContainText("Bot faylni yubora olmadi");

  // Chop etish sahifasida ham PDF tugmasi (Telegram ichida chop etish oynasi ochilmaydi)
  await page.goto(`http://127.0.0.1:5191/admin/offline/${t.id}/print`);
  await clickPdf(page, page.getByRole("button", { name: "PDF yuklab olish" }));

  // Offline reyting (moslangan o'quvchi bor) ham PDF bo'ladi
  await page.goto("http://127.0.0.1:5191/admin/tests");
  await page.getByRole("tab", { name: "Reyting" }).click();
  await page.getByRole("button", { name: "Hammasi" }).click();
  await expect(page.getByTestId("offline-ranking")).toContainText(student);
  expect(
    await pdfPages(await clickPdf(page, page.getByRole("button", { name: "PDF qilib yuklab olish" }))),
  ).toBe(1);
});

test("T-309: yuklab olish tugmasi faylni Telegram'ga ham yuboradi (Excel va rasm)", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Fayl ${Date.now()}`;
  const t = await apiPost<{ id: string }>(request, "/admin/offline-tests", admin, {
    title,
    date: "2026-12-04",
    csv: "Ism;Q1;Q2\nKarimov Aziz;1;1\nOlimova Dilnoza;1;0\n",
    sections: [],
  });
  await loginAdmin(page, request, `offline/${t.id}`);
  await page.getByRole("button", { name: "Excel, PDF, chop etish" }).click();

  // Excel: brauzerda yuklanadi va o'sha fayl nomi bilan Telegram'ga so'rov ketadi
  const [dl, sent] = await Promise.all([
    page.waitForEvent("download"),
    page.waitForRequest((r) => r.url().includes("/api/admin/me/file?name=") && r.method() === "POST"),
    page.getByRole("button", { name: "Excelʼga yuklab olish" }).first().click(),
  ]);
  expect(decodeURIComponent(new URL(sent.url()).searchParams.get("name") ?? "")).toBe(dl.suggestedFilename());
  expect(sent.headers()["content-type"]).toBe("application/octet-stream");
  // e2e'da bot o'chiq (NOTIFY_TRANSPORT=off): xodimga sababi bilan aniq xabar ko'rinadi
  await expect(page.getByTestId("notice")).toContainText("Bot faylni yubora olmadi");
  await page.screenshot({ path: "e2e/.results/admin-send-file-notice.png" });

  await page.keyboard.press("Escape");
  await page.getByTestId("offline-share-row").click();
  const box = page.getByTestId("offline-share");
  const [png, sentPng] = await Promise.all([
    page.waitForEvent("download"),
    page.waitForRequest((r) => r.url().includes("/api/admin/me/file?name=")),
    box.getByRole("button", { name: "Rasmni yuklab olish" }).click(),
  ]);
  expect(png.suggestedFilename()).toMatch(/\.png$/);
  expect(decodeURIComponent(new URL(sentPng.url()).searchParams.get("name") ?? "")).toBe(
    png.suggestedFilename(),
  );
});
