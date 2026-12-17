import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Avatar, avatarTone, BottomNav, Button, Chips, ErrorState, Field, initials, Row, Tag } from "./index";

describe("packages/ui", () => {
  it("Button: standart type=button, asosiy rang, wide", () => {
    const out = html(<Button wide>Saqlash</Button>);
    expect(out).toContain('type="button"');
    expect(out).toContain("bg-brand");
    expect(out).toContain("w-full");
  });

  it("Field: nom maydonga bog'langan, xato aria bilan", () => {
    const out = html(<Field label="Telefon" error="Raqam 9 xonali boʻlsin" />);
    const id = /<input id="([^"]+)"/.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`for="${id}"`);
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain(`aria-describedby="${id}-n"`);
  });

  it("Chips: tanlangani aria-pressed, son ko'rinadi", () => {
    const opts = [
      { value: "all", label: "Hammasi" },
      { value: "absent", label: "Kelmagan", count: 3 },
    ] as const;
    const out = html(<Chips label="Filtr" options={[...opts]} value="absent" onChange={() => undefined} />);
    expect(out.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(out).toMatch(/Kelmagan<span[^>]*>3</);
  });

  it("BottomNav: faol tab aria-current=page va qizil son", () => {
    const items = [
      { href: "/", label: "Bugun", icon: null },
      { href: "/results", label: "Natijalar", icon: null, badge: 120 },
    ];
    const out = html(<BottomNav items={items} active="/results" />);
    expect(out).toMatch(/href="\/results" aria-current="page"/);
    expect(out).not.toMatch(/href="\/" aria-current/);
    expect(out).toContain("99+");
  });

  it("Row: onClick bo'lsa tugma, bo'lmasa oddiy qator", () => {
    expect(html(<Row title="Toʻlov" onClick={() => undefined} />)).toContain("<button");
    expect(html(<Row title="Toʻlov" value="150 000" />)).not.toContain("<button");
  });

  it("Avatar: bosh harflar va id bo'yicha doimiy rang", () => {
    expect(initials("Ali  Valiyev Sobirovich")).toBe("AV");
    expect(initials(" ")).toBe("?");
    expect(avatarTone("u1")).toBe(avatarTone("u1"));
    expect(html(<Avatar id="u1" name="Ali Valiyev" />)).toContain("AV");
  });

  it("Tag va ErrorState", () => {
    expect(html(<Tag tone="bad">Qarz</Tag>)).toContain("text-danger");
    const err = html(<ErrorState message="Internet yoʻq" onRetry={() => undefined} />);
    expect(err).toContain('role="alert"');
    expect(err).toContain("Qayta urinish");
  });
});
