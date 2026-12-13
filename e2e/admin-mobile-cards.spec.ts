import { expect, test, type Page } from "@playwright/test";
import { loginAdmin } from "./api";

/** Telefonda ro'yxat kartasi: matn bir so'zdan siqilmasin, nishonlar matn ustiga chiqmasin */
async function squeezed(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const text = (el: Element) => (el.textContent ?? "").trim();
    const leavesOf = (card: Element) =>
      Array.from(card.querySelectorAll<HTMLElement>("p, span, h2, h3")).filter(
        (el) => el.children.length === 0 && text(el).length > 0,
      );
    // 3+ so'zli matn tor ustunda 3+ qatorga bo'linib ketgan
    const isSqueezed = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      const line = Number.parseFloat(getComputedStyle(el).lineHeight) || 20;
      return text(el).split(/\s+/).length >= 3 && r.height > line * 2.5 && r.width < 140;
    };
    const overlap = (a: HTMLElement, b: HTMLElement) => {
      if (a.contains(b) || b.contains(a)) return false;
      const x = a.getBoundingClientRect();
      const y = b.getBoundingClientRect();
      const w = Math.min(x.right, y.right) - Math.max(x.left, y.left);
      const h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
      return w > 2 && h > 2;
    };
    const out: string[] = [];
    const cards = document.querySelectorAll("main li > a, main li > button, main li > .card, main li.card");
    for (const card of Array.from(cards)) {
      const leaves = leavesOf(card);
      for (const el of leaves.filter(isSqueezed)) out.push(`siqilgan: "${text(el).slice(0, 40)}"`);
      leaves.forEach((a, i) =>
        leaves
          .slice(i + 1)
          .filter((b) => overlap(a, b))
          .forEach((b) => out.push(`ustma-ust: "${text(a).slice(0, 25)}" / "${text(b).slice(0, 25)}"`)),
      );
    }
    return [...new Set(out)].slice(0, 8);
  });
}

const OFFLINE = Array.from({ length: 3 }, (_, i) => ({
  id: `mock-${i}`,
  title: `Mart oyi DTM sinov testi ${i + 1}`,
  date: `2026-12-0${i + 1}`,
  groupName: "Katta guruh(Kaktus), Atom",
  questionCount: 55,
  count: 52,
  matched: 50,
  avgPercent: 64.7,
  avgScore: 35.6,
  scaleMax: 55,
  scoring: "simple",
  notifiedAt: null,
  publishedAt: i === 0 ? null : "2026-12-05T10:00:00.000Z",
}));

const PAGES = [
  "/",
  "/students",
  "/parents",
  "/payments",
  "/attendance",
  "/groups",
  "/offline",
  "/weekly",
  "/mocks",
  "/quick",
  "/content",
  "/settings",
  "/trash",
];

for (const width of [360, 375, 400])
  test(`telefonda ro'yxat kartalari ${width}px: matn siqilmaydi, nishonlar ustma-ust tushmaydi`, async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    await page.route("**/api/admin/offline-tests", (r) => r.fulfill({ json: OFFLINE }));
    await page.setViewportSize({ width, height: 900 });
    await loginAdmin(page, request);
    const issues: string[] = [];
    for (const path of PAGES) {
      await page.goto(`http://127.0.0.1:5191/admin${path}`);
      await page.waitForLoadState("networkidle");
      if (path === "/offline" && width === 375)
        await page.screenshot({ path: "e2e/.results/mobile-cards-offline-375.png", fullPage: true });
      for (const x of await squeezed(page)) issues.push(`${path}: ${x}`);
    }
    expect(issues).toEqual([]);
  });
