import type { Api, Context, NextFunction } from "grammy";
import type { BotCommandScope } from "grammy/types";

/**
 * T-248: shu bot tokeni ilgari boshqa (eski) bot uchun ishlatilgan. Foydalanuvchilarda uning
 * tavsifi, buyruqlari, pastdagi klaviaturasi va eski xabarlardagi tugmalari qolib ketgan.
 * Bu fayl ularni har ishga tushishda va har foydalanuvchining birinchi xabarida tozalaydi.
 */

/** Bot profilidagi tavsif (≤512 belgi): botni birinchi ochganda ko'rinadi */
export const botDescription = (brand: string) =>
  `📐 ${brand}: matematika darslari va testlar.\n\nIlovada:\n📚 Darslar va haftalik testlar\n📊 Natijalar va davomat\n💳 Obuna va toʻlovlar\n👨‍👩‍👧 Ota-onaga xabarlar\n\nBoshlash uchun /start bosing.`;

/** Qisqa tavsif (≤120 belgi): bot profilida va ulashilganda */
export const BOT_SHORT_DESCRIPTION =
  "Matematika darslari, testlar, natijalar va davomat. Boshlash uchun /start bosing.";

export const BOT_COMMANDS = [
  { command: "start", description: "Ilovani ochish" },
  { command: "ota", description: "Ota-onani ulash" },
];

/** Eski bot qo'ygan bo'lishi mumkin bo'lgan til va scope'lar: ulardagi buyruq va tavsif o'chiriladi */
const LANGS = ["ru", "uz", "en"] as const;
const SCOPES: BotCommandScope[] = [
  { type: "all_private_chats" },
  { type: "all_group_chats" },
  { type: "all_chat_administrators" },
];

export const STALE_BUTTON = "Bu tugma eskirgan. Ilovani ochish uchun /start bosing.";

/** Bot profili bir xil holatga: tavsif, buyruqlar, menyu tugmasi; eski til va scope qoldiqlari o'chadi */
export async function setupProfile(api: Api, opts: { brand: string; miniappUrl: string }) {
  await api.setMyDescription(botDescription(opts.brand));
  await api.setMyShortDescription(BOT_SHORT_DESCRIPTION);
  for (const language_code of LANGS) {
    await api.setMyDescription("", { language_code });
    await api.setMyShortDescription("", { language_code });
    await api.deleteMyCommands({ language_code });
    for (const scope of SCOPES) await api.deleteMyCommands({ scope, language_code });
  }
  for (const scope of SCOPES) await api.deleteMyCommands({ scope });
  await api.setMyCommands(BOT_COMMANDS);
  await api.setChatMenuButton({
    menu_button: { type: "web_app", text: "Ilova", web_app: { url: opts.miniappUrl } },
  });
}

/**
 * Pastda qotib qolgan eski klaviatura (reply keyboard): foydalanuvchining shu ishga tushishdagi birinchi
 * shaxsiy xabarida olib tashlanadi. Telegram'da klaviaturani faqat xabar bilan olib tashlash mumkin:
 * remove_keyboard bilan qisqa xabar yuboriladi va darhol o'chiriladi (klaviatura olib tashlangan qoladi).
 */
export function keyboardCleaner(onError: (e: unknown) => void, seen = new Set<number>()) {
  return async (ctx: Context, next: NextFunction) => {
    const id = ctx.from?.id;
    if (ctx.message && ctx.chat?.type === "private" && id && !seen.has(id)) {
      seen.add(id);
      try {
        const m = await ctx.reply("…", { reply_markup: { remove_keyboard: true } });
        await ctx.api.deleteMessage(m.chat.id, m.message_id);
      } catch (e) {
        onError(e);
      }
    }
    await next();
  };
}

/** Eski xabardagi tugma (bizning handler'lar tanimagan callback): javob va tugmalarni olib tashlash */
export async function staleButton(ctx: Context, onError: (e: unknown) => void) {
  await ctx.answerCallbackQuery({ text: STALE_BUTTON, show_alert: true }).catch(onError);
  await ctx.editMessageReplyMarkup({ reply_markup: { inline_keyboard: [] } }).catch(onError);
}
