import { describe, expect, it } from "vitest";
import { renderRichText } from "./rich";

describe("renderRichText (T-354)", () => {
  it("qalin, ro'yxat va sarlavha", () => {
    expect(renderRichText("## Reja\n- **Birinchi** qadam\n* ikkinchi")).toBe(
      "<strong>Reja</strong>\n• <strong>Birinchi</strong> qadam\n• ikkinchi",
    );
  });

  it("formulaga tegmaydi, qalin ichidagi formula ham chiziladi", () => {
    const html = renderRichText("**Javob: $a**b$** va $x-1$");
    expect(html.match(/class="katex"/g)).toHaveLength(2);
    expect(html).toMatch(/^<strong>Javob: /);
  });

  it("\\( \\) va \\[ \\] ham formula", () => {
    expect(renderRichText("\\(x^2\\) va \\[y\\]").match(/class="katex"/g)).toHaveLength(2);
  });

  it("ko'paytirish yulduzchasi va yopilmagan ** matn bo'lib qoladi", () => {
    expect(renderRichText("2*3*4 va **ochiq")).toBe("2*3*4 va **ochiq");
  });

  it("HTML o'tmaydi", () => {
    expect(renderRichText("**<img src=x onerror=alert(1)>**")).toBe(
      "<strong>&lt;img src=x onerror=alert(1)&gt;</strong>",
    );
  });
});
