import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AttendanceChips, Panjara, PanjaraLegend, Segment, Sheet, chipDate, trianglePoints } from "./index";

describe("Panjara", () => {
  it("geometriya maketdagidek: juftlari uchi tepada, toqlari pastda", () => {
    // docs/redesign/mockups/ilova-15: tomoni 24 bo'lgan panjara
    expect(trianglePoints(0, 24).outer).toBe("1.5,22.3 13.5,1.5 25.5,22.3");
    expect(trianglePoints(1, 24).outer).toBe("15.7,1.5 39.7,1.5 27.7,22.3");
    expect(trianglePoints(1, 24).inner).toBe("21.7,11.9 33.7,11.9 27.7,22.3");
  });

  it("har holat shakli bilan farq qiladi va so'z bilan xulosa bor", () => {
    const out = html(<Panjara label="4 darsdan 2 tasiga keldi" cells={["full", "half", "miss", "none"]} />);
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="4 darsdan 2 tasiga keldi"');
    for (const c of ["full", "half", "miss", "none"]) expect(out).toContain(`data-cell="${c}"`);
    // kechikdi: ramka + ichki yarim; kelmadi: faqat ramka
    expect(out.match(/<polygon/g)).toHaveLength(5);
  });

  it("to'q ko'k fonda boshqa ranglar", () => {
    expect(html(<Panjara onBrand label="x" cells={["full"]} />)).toContain("fill-white");
  });

  it("izoh: davomatda 4 holat, testda yarim yo'q", () => {
    expect(html(<PanjaraLegend kind="attendance" />)).toContain("Kechikdi");
    const test = html(<PanjaraLegend kind="test" />);
    expect(test.match(/<li/g)).toHaveLength(3);
  });
});

describe("Segment va Sheet", () => {
  it("Segment: tablist, faqat tanlangani fokusga kiradi", () => {
    const opts = [
      { value: "t", label: "Testlar" },
      { value: "d", label: "Davomat" },
    ];
    const out = html(<Segment label="Bo'lim" options={opts} value="d" onChange={() => undefined} />);
    expect(out).toContain('role="tablist"');
    expect(out).toMatch(/aria-selected="true" tabindex="0"[^>]*>Davomat/);
    expect(out).toMatch(/aria-selected="false" tabindex="-1"[^>]*>Testlar/);
  });

  it("Sheet: yopiq bo'lsa hech narsa, ochiqda modal dialog nomi bilan", () => {
    expect(html(<Sheet open={false} onClose={() => undefined} title="Naqd" children="x" />)).toBe("");
    const out = html(<Sheet open onClose={() => undefined} title="Naqd toʻlov" children="x" />);
    expect(out).toContain('role="dialog"');
    expect(out).toContain('aria-modal="true"');
    expect(out).toMatch(/aria-labelledby="([^"]+)".*id="\1"/);
  });
});

describe("AttendanceChips", () => {
  it("har dars: sana, belgi va so'z (rangdan tashqari)", () => {
    expect(chipDate("2026-12-12")).toBe("12.12");
    const rows = [
      { date: "2026-12-10", status: "ABSENT" as const },
      { date: "2026-12-12", status: "PRESENT" as const },
      { date: "2026-12-14", status: "LATE" as const },
    ];
    const out = html(<AttendanceChips rows={rows} label="3 darsdan 2 tasiga keldi" />);
    expect(out).toContain('aria-label="3 darsdan 2 tasiga keldi"');
    expect(out).toContain("12.12");
    expect(out).toContain("🕒");
    expect(out).toContain("kechikdi");
    expect(out).toContain("kelmadi");
    expect(out.indexOf("10.12")).toBeLessThan(out.indexOf("14.12"));
  });
});
