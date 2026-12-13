import { describe, expect, it } from "vitest";
import { A4, cellText, layoutTable, type Measure } from "./pdf-layout";
import { imagesToPdf } from "./pdf-writer";

/** Soxta o'lchov: har harf shrift o'lchamining yarmi */
const measure: Measure = (t, size) => t.length * size * 0.5;
const latin1 = (b: Uint8Array) => Array.from(b, (x) => String.fromCharCode(x)).join("");

describe("T-389 PDF yozuvchi", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
  const page = { jpeg, px: { w: 10, h: 14 }, pt: A4 };

  it("haqiqiy PDF tuzilmasi: sarlavha, har sahifada rasm, xref ofsetlari obyektlarga to'g'ri ko'rsatadi", () => {
    const pdf = imagesToPdf([page, page]);
    const s = latin1(pdf);
    expect(s.startsWith("%PDF-1.4")).toBe(true);
    expect(s.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(s).toContain("/Type /Pages /Count 2 /Kids [3 0 R 6 0 R]");
    expect(s.match(/\/Subtype \/Image \/Width 10 \/Height 14/g)).toHaveLength(2);
    expect(s).toContain("/MediaBox [0 0 595.28 841.89]");
    const xref = Number(/startxref\n(\d+)/.exec(s)?.[1]);
    expect(s.slice(xref, xref + 4)).toBe("xref");
    const offsets = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(8);
    offsets.forEach((o, i) => expect(s.slice(o).startsWith(`${i + 1} 0 obj\n`)).toBe(true));
    // JPEG baytlari o'zgarmasdan ichida
    expect(s).toContain(latin1(jpeg));
  });
});

describe("T-389 jadvalni sahifalarga joylash", () => {
  const head = ["№", "Ism", "Ball"];

  it("kichik jadval: tik A4, 9 pt, bitta sahifa; son vergul bilan, bo'sh katak bo'sh", () => {
    const l = layoutTable([head, [1, "Aziz", 7.5], [2, "Lola", null]], measure, 2);
    expect(l.page).toEqual(A4);
    expect(l.font).toBe(9);
    expect(l.pages).toEqual([
      [
        ["1", "Aziz", "7,5"],
        ["2", "Lola", ""],
      ],
    ]);
    expect(l.head).toEqual(head);
    expect(cellText(0)).toBe("0");
  });

  it("ko'p qator: sahifalarga bo'linadi, hech bir qator yo'qolmaydi, birinchi sahifada sarlavha joyi", () => {
    const body = Array.from({ length: 120 }, (_, i) => [i + 1, `Oʻquvchi ${i + 1}`, i]);
    const l = layoutTable([head, ...body], measure, 3);
    expect(l.pages.length).toBeGreaterThan(1);
    expect(l.pages.flat()).toHaveLength(120);
    expect(l.pages[0]!.length).toBeLessThan(l.pages[1]!.length);
  });

  it("ustun ko'p: avval shrift kichrayadi, keyin yotiq sahifa; jadval sahifa kengligidan oshmaydi", () => {
    const wide = Array.from({ length: 24 }, (_, i) => `Boʻlim ${i + 1}`);
    const l = layoutTable([wide, wide.map(() => "12/15")], measure, 1);
    expect(l.page.w).toBeGreaterThan(l.page.h);
    expect(l.widths.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(l.page.w - 56 + 0.01);
  });

  it("bo'sh jadval ham bitta sahifa beradi (faqat sarlavha)", () => {
    expect(layoutTable([head], measure, 1).pages).toEqual([[]]);
  });
});
