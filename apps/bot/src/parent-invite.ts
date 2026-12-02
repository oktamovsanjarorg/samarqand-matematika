import { Keyboard, type Bot, type CommandContext, type Context } from "grammy";
import type { createInternalApi } from "./internal-api";
import { profileOf } from "./internal-api";
import {
  PARENT_ASK_CONTACT,
  PARENT_NOT_MINE,
  PARENT_PREVIEW_REPLIES,
  PHONE_REPLIES,
  SHARE_CONTACT_BUTTON,
  parentConfirmMessage,
} from "./messages";
import type { createPendingStore } from "./pending";

type Deps = {
  api: ReturnType<typeof createInternalApi>;
  pending: ReturnType<typeof createPendingStore>;
  logError: (where: string, e: unknown) => void;
};

/**
 * T-231: ota-ona havolasi (t.me/<bot>?start=p_<kod>, o'quvchi /ota bilan yoki ustoz kartadan yuboradi).
 * Avval "...ning ota-onasimisiz?" (Ha/Yo'q), "Ha" bo'lsa raqam so'raladi. Raqam kelgach ulanish
 * main.ts dagi message:contact da (pending kod bilan) yaratiladi.
 */
export function parentInvite(bot: Bot, { api, pending, logError }: Deps) {
  const clearButtons = (ctx: Context) =>
    ctx
      .editMessageReplyMarkup({ reply_markup: { inline_keyboard: [] } })
      .catch((e: unknown) => logError("tugmani olib tashlash", e));

  bot.callbackQuery(/^pp:([0-9A-F]{8})$/, async (ctx) => {
    pending.set(ctx.from.id, ctx.match[1] ?? "");
    await ctx.answerCallbackQuery().catch((e: unknown) => logError("tugma javobi", e));
    await clearButtons(ctx);
    const keyboard = new Keyboard().requestContact(SHARE_CONTACT_BUTTON).oneTime().resized();
    await ctx.reply(PARENT_ASK_CONTACT, { reply_markup: keyboard });
  });

  bot.callbackQuery("pn", async (ctx) => {
    await ctx.answerCallbackQuery().catch((e: unknown) => logError("tugma javobi", e));
    await clearButtons(ctx);
    await ctx.reply(PARENT_NOT_MINE);
  });

  /** /start p_<kod> */
  return async function ask(ctx: CommandContext<Context>, code: string) {
    if (!ctx.from) return;
    try {
      const r = await api.parentPreview(code, profileOf(ctx.from));
      if (r.status !== "ok") {
        await ctx.reply(PARENT_PREVIEW_REPLIES[r.status]);
        return;
      }
      const { text, keyboard } = parentConfirmMessage(r.studentName, code);
      await ctx.reply(text, { reply_markup: keyboard });
    } catch (e) {
      logError("ota-ona havolasi", e);
      await ctx.reply(PHONE_REPLIES.failed);
    }
  };
}
