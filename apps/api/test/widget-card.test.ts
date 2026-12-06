import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { widgetCardHtml } from "../src/notify/widget-card";

describe("T-304 vidjet kartochkasi", () => {
  it("matn qochiriladi: HTML yoki skript kirib qolmaydi", () => {
    const html = widgetCardHtml({
      kicker: "Haftalik test",
      title: `<script>alert("x")</script> & 'Ali'`,
      value: "18/25",
      tone: "good",
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&amp; &#39;Ali&#39;");
  });

  it("foiz 0..100 oralig'ida qisiladi", () => {
    const html = widgetCardHtml({ kicker: "k", title: "t", value: "v", tone: "bad", percent: 140 });
    expect(html).toContain("width:100%");
  });

  it("Telegram chegarasi: 32 KB dan kichik, siqilgani 4096 baytdan kichik", () => {
    const rows = Array.from({ length: 12 }, (_, i) => [`Mavzu ${i + 1}`, `${i}/10`] as [string, string]);
    const html = widgetCardHtml({
      kicker: "Haftalik test",
      title: "Uzun ismli farzand ".repeat(5),
      value: "18/25",
      tone: "warn",
      note: "3/40-oʻrin",
      percent: 72,
      rows,
    });
    expect(Buffer.byteLength(html)).toBeLessThan(32 * 1024);
    expect(deflateSync(html, { level: 9 }).length).toBeLessThan(4096);
  });
});
