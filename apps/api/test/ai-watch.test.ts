import { Logger } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { AiHealth } from "../src/ai/ai-health";
import { parseBalance } from "../src/ai/deepseek-balance";
import type { Env } from "../src/config/env";
import { AI_UP_TEXT, AiWatch, aiDownText, lowBalanceText } from "../src/notify/ai-watch";
import type { AlertService } from "../src/notify/alert.service";

function setup() {
  const sent: { key: string; html: string }[] = [];
  const alert = { ai: (key: string, html: string) => sent.push({ key, html }) } as unknown as AlertService;
  const health = new AiHealth();
  const env = { AI_PROVIDER: "off", WEEKLY_TICK_SEC: 0 } as unknown as Env;
  const watch = new AiWatch(health, alert, env);
  watch.onModuleInit();
  return { sent, health, watch };
}

describe("AI hisobi kuzatuvi (T-268)", () => {
  it("hisob xatosi boshlanganda va tugaganda bittadan xabar; vaqtincha xatoda jim", () => {
    const { sent, health } = setup();
    health.fail(503);
    health.fail(0);
    expect(sent).toEqual([]);
    health.fail(402);
    health.fail(402);
    health.fail(401);
    expect(sent).toEqual([{ key: "down|402", html: aiDownText(402) }]);
    expect(sent[0]?.html).toContain("AI hisobida mablagʻ tugagan");
    health.ok();
    health.ok();
    expect(sent.at(-1)).toEqual({ key: "up", html: AI_UP_TEXT });
    expect(sent).toHaveLength(2);
    // Vaqtincha xatodan keyin tiklanish xabari yo'q
    health.fail(500);
    health.ok();
    expect(sent).toHaveLength(2);
  });

  it("qoldiq 2 dollardan kam: Telegram'ga xabar yo'q, faqat log (kuniga bir marta)", async () => {
    const { sent, watch } = setup();
    const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const at = (h: number) => new Date(Date.UTC(2026, 11, 5, h));
    expect(await watch.check(at(1), () => Promise.resolve(5))).toBe(false);
    expect(await watch.check(at(2), () => Promise.resolve(1.5))).toBe(true);
    expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("1.50 dollar qoldi"));
    expect(lowBalanceText(1.5)).toContain("1.50 dollar qoldi");
    expect(await watch.check(at(3), () => Promise.resolve(1.2))).toBe(false);
    expect(await watch.check(at(4), () => Promise.resolve(null))).toBe(false);
    expect(await watch.check(at(5), () => Promise.resolve(10))).toBe(false);
    expect(await watch.check(at(6), () => Promise.resolve(0.4))).toBe(true);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(sent).toEqual([]);
    warn.mockRestore();
  });

  it("DeepSeek /user/balance javobi: USD qatori, tushunilmasa null", () => {
    const json = {
      is_available: true,
      balance_infos: [
        { currency: "CNY", total_balance: "50.00" },
        { currency: "USD", total_balance: "3.25" },
      ],
    };
    expect(parseBalance(json)).toBe(3.25);
    expect(parseBalance({ balance_infos: [{ currency: "CNY", total_balance: "7" }] })).toBe(7);
    expect(parseBalance({})).toBeNull();
    expect(parseBalance(null)).toBeNull();
    expect(parseBalance({ balance_infos: [{ currency: "USD", total_balance: "x" }] })).toBeNull();
  });
});
