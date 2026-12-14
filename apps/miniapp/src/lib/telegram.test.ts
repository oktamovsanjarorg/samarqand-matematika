import { SURFACE } from "@samarqand/ui-tokens/chrome";
import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("window", {});
const { CHROME, paintChrome } = await import("./telegram");

const at = (min: string) => (v: string) => Number(v) <= Number(min);

function fake(version: string) {
  return {
    initData: "x",
    ready: vi.fn(),
    expand: vi.fn(),
    onEvent: vi.fn(),
    isVersionAtLeast: at(version),
    setHeaderColor: vi.fn(),
    setBackgroundColor: vi.fn(),
    setBottomBarColor: vi.fn(),
  };
}

describe("T-392 fon Telegram mavzusidan olinmaydi", () => {
  it("Telegram paneli ilovaning och ko'k foni bilan bir xil", () => {
    // tokens.css bilan bir xilligini apps/admin/src/lib/telegram.test.ts tekshiradi
    expect(CHROME).toBe(SURFACE);
    expect(CHROME).toBe("#e6f0fa");
  });

  it("tepa, orqa va pastki panel bir rangda, Telegram kalitlari ishlatilmaydi", () => {
    const app = fake("8.0");
    paintChrome(app);
    expect(app.setHeaderColor).toHaveBeenCalledWith(CHROME);
    expect(app.setBackgroundColor).toHaveBeenCalledWith(CHROME);
    expect(app.setBottomBarColor).toHaveBeenCalledWith(CHROME);
  });

  it("eski Telegram'da faqat qo'llaydigani chaqiriladi", () => {
    const old = fake("6.1");
    paintChrome(old);
    expect(old.setBackgroundColor).toHaveBeenCalledWith(CHROME);
    expect(old.setHeaderColor).not.toHaveBeenCalled();
    expect(old.setBottomBarColor).not.toHaveBeenCalled();
    const older = fake("6.0");
    paintChrome(older);
    expect(older.setBackgroundColor).not.toHaveBeenCalled();
  });
});
