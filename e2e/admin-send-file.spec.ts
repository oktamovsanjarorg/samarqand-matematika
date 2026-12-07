import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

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
