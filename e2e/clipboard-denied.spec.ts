import { expect, test, type Page } from "@playwright/test";
import { adminHeaders, apiPost, createStudent } from "./api";
import { E2E_PREFIX, openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";

/** Ayrim Android'larda Telegram WebView navigator.clipboard'ni rad etadi (prod, 2026-12-23: /billing) */
async function denyClipboard(page: Page, legacyWorks: boolean) {
  await page.addInitScript((works) => {
    const w = window as unknown as { copied: string[] };
    w.copied = [];
    const writeText = () => Promise.reject(new DOMException("Write permission denied.", "NotAllowedError"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText } });
    document.execCommand = () => {
      if (works) w.copied.push((document.activeElement as HTMLTextAreaElement).value);
      return works;
    };
  }, legacyWorks);
}

for (const legacyWorks of [true, false]) {
  test(`nusxalash rad etilsa: ${legacyWorks ? "eski usul bilan nusxalanadi" : "sababi aytiladi"}, xato chiqmaydi`, async ({
    page,
    request,
  }) => {
    const admin = await adminHeaders(request);
    await apiPost(request, "/admin/plans", admin, {
      name: `${E2E_PREFIX}Nusxa ${Date.now()}`,
      priceUzs: 150_000,
      durationDays: 30,
    });
    await request.put(`${API}/admin/billing-card`, {
      headers: admin,
      data: { number: "8600000000000000", holder: `${E2E_PREFIX}Ustoz` },
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await denyClipboard(page, legacyWorks);
    const s = await createStudent(request, { fullName: "Nusxa Oluvchi", phone: "998901112297" });
    await openAsTelegram(page, { id: s.tg, first_name: "Oquvchi" });
    await page.getByRole("link", { name: /Oylik toʻlov/ }).click();
    await page.getByRole("button", { name: /Karta orqali toʻlash/ }).click();
    const card = page.getByTestId("card");
    await card.getByRole("button", { name: "Karta raqamini nusxalash" }).click();
    if (legacyWorks) {
      await expect(card.getByText("Karta raqami nusxalandi")).toBeAttached();
      expect(await page.evaluate(() => (window as unknown as { copied: string[] }).copied)).toEqual([
        "8600000000000000",
      ]);
    } else {
      await expect(card.getByText(/Nusxalanmadi/)).toBeVisible();
      await page.screenshot({ path: "e2e/.results/clipboard-denied.png" });
    }
    expect(errors).toEqual([]);
  });
}
