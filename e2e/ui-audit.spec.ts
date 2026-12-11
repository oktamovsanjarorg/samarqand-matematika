import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { loginAdmin } from "./api";
import { shotName, violations } from "./axe";

/**
 * T-271 (`pnpm ui:audit`): hamma admin sahifasi 320/390/1024/1440 kenglikda: skrinshot, axe (WCAG AA) va
 * gorizontal toshish. Natija e2e/.results/ui-audit/ ga (rasmlar va report.md). Oddiy `pnpm e2e` da ishlamaydi
 */
const WIDTHS = [320, 390, 1024, 1440];
const PAGES = [
  "/",
  "/students",
  "/students?filter=new",
  "/parents",
  "/payments",
  "/attendance",
  "/groups",
  "/offline",
  "/weekly",
  "/mocks",
  "/content",
  "/broadcast",
  "/stats",
  "/ai",
  "/settings",
  "/audit",
  "/trash",
];
const OUT = "e2e/.results/ui-audit";

/** Ekrandan o'ngga chiqib ketgan ko'rinadigan elementlar (sahifa gorizontal suriladigan bo'lib qoladi) */
async function overflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= w + 1) return [];
    const out: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.right <= w + 1) continue;
      // Ichida o'zi surilmaydigan konteynerdagi eng tashqi toshgan element
      const parent = el.parentElement?.getBoundingClientRect();
      if (parent && parent.right > w + 1) continue;
      const id = el.dataset.testid ? `[data-testid=${el.dataset.testid}]` : "";
      out.push(
        `${el.tagName.toLowerCase()}${id}.${[...el.classList].slice(0, 3).join(".")} (+${Math.round(r.right - w)}px)`,
      );
      if (out.length >= 5) break;
    }
    return out;
  });
}

test("T-271: admin sahifalari 4 kenglikda: axe va gorizontal toshish", async ({ page, request }) => {
  test.skip(!process.env.UI_AUDIT, "Faqat `pnpm ui:audit` bilan");
  test.setTimeout(900_000);
  mkdirSync(OUT, { recursive: true });
  await loginAdmin(page, request);
  const issues: string[] = [];
  // T-369: tungi rejim (Telegram): ranglar kenglikka bog'liq emas, telefon va kompyuter yetarli
  const runs = [
    ...WIDTHS.map((width) => ({ width, dark: false })),
    { width: 390, dark: true },
    { width: 1440, dark: true },
  ];
  for (const { width, dark } of runs) {
    await page.evaluate((on) => {
      localStorage.setItem("admin.scheme", on ? "dark" : "light");
      if (on) localStorage.setItem("admin.surface", "35 46 60");
      else localStorage.removeItem("admin.surface");
    }, dark);
    await page.setViewportSize({ width, height: 900 });
    for (const path of PAGES) {
      await page.goto(`http://127.0.0.1:5191/admin${path}`);
      await page.waitForLoadState("networkidle");
      const name = `${dark ? "dark-" : ""}${width}-${shotName(path.replace("?", "-").replace("=", "-"))}`;
      await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
      for (const o of await overflow(page)) issues.push(`${width}px ${path} toshish: ${o}`);
      // axe kenglikka deyarli bog'liq emas: ikki chekka kenglikda yetarli
      if (dark || width === 320 || width === 1440)
        issues.push(...(await violations(page, `${dark ? "tungi " : ""}${width}px ${path}`)));
    }
  }
  writeFileSync(
    `${OUT}/report.md`,
    `# UI audit (T-271)\n\n${issues.length ? issues.map((i) => `- ${i}`).join("\n") : "Muammo topilmadi."}\n`,
  );
  expect(issues).toEqual([]);
});
