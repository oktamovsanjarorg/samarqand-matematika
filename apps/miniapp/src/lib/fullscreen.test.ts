import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("window", {});
const { canFullscreen, toggleFullscreen } = await import("./fullscreen");

const app = (platform: string, version: string, isFullscreen = false) => ({
  platform,
  isFullscreen,
  isVersionAtLeast: (v: string) => Number(v) <= Number(version),
  requestFullscreen: vi.fn(),
  exitFullscreen: vi.fn(),
});

describe("Kompyuterda to'liq ekran tugmasi (Sanjar 2026-12-17)", () => {
  it("Telegram Desktop, macOS, web — tugma bor, to'liq ekranda ham", () => {
    for (const p of ["tdesktop", "macos", "weba", "webk"]) {
      expect(canFullscreen(app(p, "8.0"))).toBe(true);
      expect(canFullscreen(app(p, "8.0", true))).toBe(true);
    }
  });

  it("telefonda, eski Telegram'da va brauzerda — yo'q", () => {
    expect(canFullscreen(app("android", "8.0"))).toBe(false);
    expect(canFullscreen(app("ios", "9.1"))).toBe(false);
    expect(canFullscreen(app("tdesktop", "7.10"))).toBe(false);
    expect(canFullscreen(undefined)).toBe(false);
  });

  it("toggle: kichik oynada kiradi, to'liq ekranda chiqadi, telefonda hech narsa qilmaydi", () => {
    const small = app("tdesktop", "8.0");
    toggleFullscreen(small);
    expect(small.requestFullscreen).toHaveBeenCalled();
    const full = app("tdesktop", "8.0", true);
    toggleFullscreen(full);
    expect(full.exitFullscreen).toHaveBeenCalled();
    const phone = app("android", "8.0");
    toggleFullscreen(phone);
    expect(phone.requestFullscreen).not.toHaveBeenCalled();
  });
});
