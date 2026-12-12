import { describe, expect, it } from "vitest";
import { AiHealth } from "../src/ai/ai-health";
import { AI_UP_TEXT, AiWatch, aiDownText } from "../src/notify/ai-watch";
import type { AlertService } from "../src/notify/alert.service";

function setup() {
  const sent: { key: string; html: string }[] = [];
  const alert = { ai: (key: string, html: string) => sent.push({ key, html }) } as unknown as AlertService;
  const health = new AiHealth();
  new AiWatch(health, alert).onModuleInit();
  return { sent, health };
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
});
