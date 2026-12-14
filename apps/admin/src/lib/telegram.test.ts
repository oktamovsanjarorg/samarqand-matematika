import { describe, expect, it, vi } from "vitest";
import { initTelegram, syncFullscreen, wantsFullscreen } from "./telegram";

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
