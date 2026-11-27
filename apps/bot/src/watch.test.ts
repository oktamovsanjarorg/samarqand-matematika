import { describe, expect, it } from "vitest";
import { createWatch, DISK_LIMIT, FAILS_BEFORE_ALERT } from "./watch";

function setup() {
  const state = { ok: true, disk: 50 as number | null, sent: [] as string[] };
  const check = createWatch({
    healthy: async () => {
      if (state.ok) return true;
      throw new Error("ulanib bo'lmadi");
    },
    diskPercent: async () => state.disk,
    send: async (t) => void state.sent.push(t),
  });
  return { state, check };
}

describe("server nazorati (T-195)", () => {
  it("ilova ketma-ket yiqilsa bir marta xabar, tuzalganda bir marta", async () => {
    const { state, check } = setup();
    state.ok = false;
    for (let i = 0; i < FAILS_BEFORE_ALERT - 1; i++) await check();
    expect(state.sent).toEqual([]);
    await check();
    await check();
    expect(state.sent).toHaveLength(1);
    expect(state.sent[0]).toContain("javob bermayapti");
    state.ok = true;
    await check();
    await check();
    expect(state.sent).toHaveLength(2);
    expect(state.sent[1]).toContain("yana ishlayapti");
  });

  it("qisqa uzilish (deploy) xabar bermaydi", async () => {
    const { state, check } = setup();
    state.ok = false;
    await check();
    state.ok = true;
    await check();
    expect(state.sent).toEqual([]);
  });

  it("disk chegaradan oshsa bir marta, 5% bo'shagach bir marta; aniqlanmasa jim", async () => {
    const { state, check } = setup();
    state.disk = DISK_LIMIT;
    await check();
    state.disk = DISK_LIMIT - 2;
    await check();
    expect(state.sent).toEqual([expect.stringContaining(`${DISK_LIMIT}% band`)]);
    state.disk = DISK_LIMIT - 6;
    await check();
    state.disk = null;
    await check();
    expect(state.sent).toHaveLength(2);
    expect(state.sent[1]).toContain("Disk boʻshadi");
  });
});
