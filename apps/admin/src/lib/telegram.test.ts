import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CHROME, initTelegram, syncFullscreen, wantsFullscreen } from "./telegram";

const at = (min: string) => (v: string) => Number(v) <= Number(min);

function fake(platform: string, version: string) {
  return {
    initData: "x",
    platform,
    ready: vi.fn(),
    expand: vi.fn(),
    isVersionAtLeast: at(version),
    disableVerticalSwipes: vi.fn(),
    requestFullscreen: vi.fn(),
    setHeaderColor: vi.fn(),
    setBackgroundColor: vi.fn(),
    setBottomBarColor: vi.fn(),
  };
}

describe("T-391 Telegram butun ekran", () => {
  it("faqat telefonda va 8.0+ da", () => {
    expect(wantsFullscreen(fake("android", "8.0"))).toBe(true);
    expect(wantsFullscreen(fake("ios", "9.1"))).toBe(true);
    expect(wantsFullscreen(fake("ios", "7.10"))).toBe(false);
    expect(wantsFullscreen(fake("tdesktop", "9.1"))).toBe(false);
    expect(wantsFullscreen(fake("weba", "9.1"))).toBe(false);
  });

  it("telefonda butun ekran so'raydi, kompyuterda yo'q", () => {
    vi.stubGlobal("document", { documentElement: { dataset: {} } });
    const phone = fake("android", "8.0");
    initTelegram(phone);
    expect(phone.ready).toHaveBeenCalled();
    expect(phone.requestFullscreen).toHaveBeenCalled();
    const desk = fake("tdesktop", "8.0");
    initTelegram(desk);
    expect(desk.expand).toHaveBeenCalled();
    expect(desk.requestFullscreen).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("butun ekran belgisi html'da: sarlavha va menyu shunga qarab joylashadi", () => {
    const root = { dataset: {} as Record<string, string> } as unknown as HTMLElement;
    syncFullscreen({ isFullscreen: true }, root);
    expect(root.dataset.tgFull).toBe("1");
    syncFullscreen({ isFullscreen: false }, root);
    expect(root.dataset.tgFull).toBeUndefined();
  });

  it("Telegram'dan tashqarida hech narsa qilmaydi", () => {
    const web = { ...fake("android", "8.0"), initData: "" };
    initTelegram(web);
    expect(web.ready).not.toHaveBeenCalled();
    expect(web.requestFullscreen).not.toHaveBeenCalled();
  });
});

describe("T-392 panel foni Telegram mavzusidan olinmaydi", () => {
  it("Telegram oynasi ranglari tokens.css bilan bir xil: sahifa --c-surface (och ko'k), sarlavha --c-section", () => {
    const css = readFileSync(new URL("../../../../packages/ui-tokens/tokens.css", import.meta.url), "utf8");
    const hex = (name: string) => {
      const rgb = new RegExp(`--c-${name}:\\s*(\\d+) (\\d+) (\\d+)`).exec(css)?.slice(1) ?? [];
      return "#" + rgb.map((n) => Number(n).toString(16).padStart(2, "0")).join("");
    };
    expect(CHROME.background).toBe(hex("surface"));
    expect(CHROME.background).toBe("#e6f0fa");
    expect(CHROME.header).toBe(hex("section"));
  });

  it("Telegram'ning orqa va pastki paneli ham och ko'k", () => {
    vi.stubGlobal("document", { documentElement: { dataset: {} } });
    const tg = fake("tdesktop", "8.0");
    initTelegram(tg);
    expect(tg.setHeaderColor).toHaveBeenCalledWith(CHROME.header);
    expect(tg.setBackgroundColor).toHaveBeenCalledWith(CHROME.background);
    expect(tg.setBottomBarColor).toHaveBeenCalledWith(CHROME.background);
    vi.unstubAllGlobals();
  });
});
