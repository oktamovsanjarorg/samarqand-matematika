import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("window", {});
const { canExpand } = await import("./fullscreen");

const app = (platform: string, version: string, isFullscreen = false) => ({
  platform,
  isFullscreen,
  isVersionAtLeast: (v: string) => Number(v) <= Number(version),
});

describe("Kompyuterda «Kengaytirish» (Sanjar 2026-12-15)", () => {
  it("Telegram Desktop, macOS, web — kichik oynada taklif qilinadi", () => {
    for (const p of ["tdesktop", "macos", "weba", "webk"]) expect(canExpand(app(p, "8.0"))).toBe(true);
  });

  it("to'liq ekranda, telefonda, eski Telegram'da va brauzerda — yo'q", () => {
    expect(canExpand(app("tdesktop", "8.0", true))).toBe(false);
    expect(canExpand(app("android", "8.0"))).toBe(false);
    expect(canExpand(app("ios", "9.1"))).toBe(false);
    expect(canExpand(app("tdesktop", "7.10"))).toBe(false);
    expect(canExpand(undefined)).toBe(false);
  });
});
