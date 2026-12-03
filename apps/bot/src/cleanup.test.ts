import type { Context } from "grammy";
import { describe, expect, it, vi } from "vitest";
import { BOT_SHORT_DESCRIPTION, botDescription, keyboardCleaner, staleButton, STALE_BUTTON } from "./cleanup";

type Fake = { ctx: Context; reply: ReturnType<typeof vi.fn>; del: ReturnType<typeof vi.fn> };
function fake(opts: { id: number; chat?: string; message?: boolean }): Fake {
  const reply = vi.fn().mockResolvedValue({ chat: { id: opts.id }, message_id: 7 });
  const del = vi.fn().mockResolvedValue(true);
  const ctx = {
    from: { id: opts.id },
    chat: { type: opts.chat ?? "private" },
    message: opts.message === false ? undefined : { text: "📚 Kurslar" },
    reply,
    api: { deleteMessage: del },
  } as unknown as Context;
  return { ctx, reply, del };
}

describe("eski bot qoldiqlari (T-248)", () => {
  it("tavsiflar Telegram chegarasida, o'zbekcha va eski 'test kodi' matnisiz", () => {
    const d = botDescription("Samarqand matematika maktabi");
    expect(d.length).toBeLessThanOrEqual(512);
    expect(BOT_SHORT_DESCRIPTION.length).toBeLessThanOrEqual(120);
    expect(d).toContain("/start");
    expect(`${d} ${BOT_SHORT_DESCRIPTION}`).not.toMatch(/test kodi|kodini kiriting/i);
  });

  it("pastki klaviatura har foydalanuvchida bir marta olib tashlanadi, yordamchi xabar o'chiriladi", async () => {
    const clean = keyboardCleaner(() => undefined);
    const next = vi.fn().mockResolvedValue(undefined);
    const a = fake({ id: 1 });
    await clean(a.ctx, next);
    expect(a.reply).toHaveBeenCalledWith("…", { reply_markup: { remove_keyboard: true } });
    expect(a.del).toHaveBeenCalledWith(1, 7);
    const again = fake({ id: 1 });
    await clean(again.ctx, next);
    expect(again.reply).not.toHaveBeenCalled();
    // Guruh chati va tugma bosish (xabar emas) tegilmaydi
    const group = fake({ id: 2, chat: "group" });
    await clean(group.ctx, next);
    const callback = fake({ id: 3, message: false });
    await clean(callback.ctx, next);
    expect(group.reply).not.toHaveBeenCalled();
    expect(callback.reply).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(4);
  });

  it("xato bo'lsa ham asosiy handler ishlaydi", async () => {
    const errors: unknown[] = [];
    const clean = keyboardCleaner((e) => errors.push(e));
    const a = fake({ id: 5 });
    a.reply.mockRejectedValue(new Error("blocked"));
    const next = vi.fn().mockResolvedValue(undefined);
    await clean(a.ctx, next);
    expect(errors).toHaveLength(1);
    expect(next).toHaveBeenCalledOnce();
  });

  it("eski tugma: ogohlantirish va tugmalar olib tashlanadi", async () => {
    const answer = vi.fn().mockResolvedValue(true);
    const edit = vi.fn().mockResolvedValue(true);
    const ctx = { answerCallbackQuery: answer, editMessageReplyMarkup: edit } as unknown as Context;
    await staleButton(ctx, () => undefined);
    expect(answer).toHaveBeenCalledWith({ text: STALE_BUTTON, show_alert: true });
    expect(edit).toHaveBeenCalledWith({ reply_markup: { inline_keyboard: [] } });
  });
});
