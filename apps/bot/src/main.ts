import { Bot, type CommandContext, type Context } from "grammy";
import { loadBotEnv } from "./env";
import {
  looksLikeKey,
  parseNewStudentMerge,
  parseParentApprove,
  type ParentApproveResult,
  parseNewStudentPick,
  type PendingStudentsResult,
  type StudentMergeResult,
  type StudentPickResult,
} from "@samarqand/shared";
import { keyboardCleaner, setupProfile, staleButton } from "./cleanup";
import { createInternalApi, profileOf } from "./internal-api";
import {
  ADMIN_FAILED,
  ADMIN_NOT_STAFF,
  MESSAGE_FAILED,
  MESSAGE_REPLIES,
  PARENT_ONLY_STUDENT,
  PARENT_REPLIES,
  PHONE_REPLIES,
  STAFF_INVITE_FAILED,
  STAFF_INVITE_REPLIES,
  UNKNOWN_COMMAND,
  adminLinkMessage,
  parentInviteMessage,
  startMessage,
} from "./messages";
import { describeBotError } from "./log";
import { approveOutcome } from "./parent-approve";
import { parentInvite } from "./parent-invite";
import { quickAttach } from "./quick-attach";
import { createPendingStore } from "./pending";
import {
  linkRowsOnly,
  mergeOutcome,
  pendingReply,
  pickOutcome,
  withNote,
  withRichNote,
  type PickOutcome,
} from "./student-pick";
import { createWatch, rootDiskPercent } from "./watch";

const env = loadBotEnv();
const bot = new Bot(env.BOT_TOKEN);
const api = createInternalApi({ baseUrl: env.API_INTERNAL_URL, botToken: env.BOT_TOKEN });
const pendingParents = createPendingStore();
// T-141: logga shaxsiy ma'lumot (ism, chat_id, xabar matni) tushmaydi
const logError = (where: string, e: unknown) => console.error(`${where}: ${describeBotError(e)}`);
// T-248: eski botdan qolgan pastki klaviatura birinchi xabarda olib tashlanadi (handler'lardan oldin)
bot.use(keyboardCleaner((e) => logError("eski klaviatura", e)));
const askParent = parentInvite(bot, { api, pending: pendingParents, logError });
// T-342: xodim kalit yoki test rasmini yuborsa "Qaysi testga biriktiray?" (qa: tugmalari shu yerda)
const quick = quickAttach(bot, { api, logError });

/** T-155: ustozning yordamchi taklif havolasi t.me/<bot>?start=s_<kod> */
async function acceptStaffInvite(ctx: CommandContext<Context>, code: string) {
  if (!ctx.from || ctx.chat.type !== "private") return;
  try {
    const { status } = await api.staffInvite(profileOf(ctx.from), code);
    await ctx.reply(STAFF_INVITE_REPLIES[status]);
  } catch (e) {
    logError("yordamchi taklifi", e);
    await ctx.reply(STAFF_INVITE_FAILED);
  }
}

/** T-298: bazaga yozamiz: ustoz "Yangi" va "Hammasi"da ko'radi. Xato bo'lsa ham salom yuboriladi */
async function markSeen(ctx: CommandContext<Context>) {
  if (!ctx.from || ctx.chat.type !== "private") return null;
  return api.userSeen(profileOf(ctx.from)).catch((e: unknown) => logError("start yozuvi", e));
}

bot.command("start", async (ctx) => {
  const staffCode = /^s_([A-Za-z0-9_-]{22})$/.exec(ctx.match)?.[1];
  if (staffCode) return acceptStaffInvite(ctx, staffCode);
  // Ota-ona havolasi: t.me/<bot>?start=p_<kod>
  const code = /^p_([0-9A-Fa-f]{8})$/.exec(ctx.match)?.[1];
  // T-231: avval "...ning ota-onasimisiz?", "Ha" bosilsa raqam so'raladi
  if (code && ctx.chat.type === "private") return askParent(ctx, code.toUpperCase());
  const seen = await markSeen(ctx);
  const { text, keyboard } = startMessage({
    firstName: ctx.from?.first_name ?? "",
    miniappUrl: env.MINIAPP_URL,
    panelUrl: seen?.panelUrl ?? null,
    member: seen?.member,
  });
  await ctx.reply(text, { parse_mode: "HTML", reply_markup: keyboard });
});

// Kirish havolasi faqat shaxsiy chatda beriladi: guruhda boshqalar ko'rib qolmasligi uchun
bot.command("admin", async (ctx) => {
  if (ctx.chat.type !== "private" || !ctx.from) return;
  try {
    const { url } = await api.adminLoginLink(profileOf(ctx.from));
    if (!url) {
      await ctx.reply(ADMIN_NOT_STAFF);
      return;
    }
    const { text, keyboard } = adminLinkMessage(url);
    await ctx.reply(text, { reply_markup: keyboard });
  } catch (e) {
    logError("admin havola", e);
    await ctx.reply(ADMIN_FAILED);
  }
});

// O'quvchi: ota-onaga yuboriladigan havola
bot.command("ota", async (ctx) => {
  if (ctx.chat.type !== "private" || !ctx.from) return;
  try {
    const { code } = await api.parentCode(profileOf(ctx.from));
    if (!code) {
      await ctx.reply(PARENT_ONLY_STUDENT);
      return;
    }
    const { text, keyboard } = parentInviteMessage(`https://t.me/${ctx.me.username}?start=p_${code}`);
    await ctx.reply(text, { reply_markup: keyboard });
  } catch (e) {
    logError("ota kodi", e);
    await ctx.reply(PHONE_REPLIES.failed);
  }
});

// Raqam ulashish: ota-ona havolasidan keyin yoki o'quvchining o'zi (Mini App requestContact)
bot.on("message:contact", async (ctx) => {
  if (ctx.chat.type !== "private") return;
  const { phone_number, user_id } = ctx.message.contact;
  const body = { from: profileOf(ctx.from), contact: { phone_number, user_id } };
  const code = pendingParents.take(ctx.from.id);
  let reply: string = PHONE_REPLIES.failed;
  try {
    reply = code
      ? (PARENT_REPLIES[(await api.parentLink({ ...body, code })).status] ?? reply)
      : PHONE_REPLIES[(await api.userPhone(body)).status];
  } catch (e) {
    logError("raqam", e);
  }
  await ctx.reply(reply, { reply_markup: { remove_keyboard: true } });
});

// T-197: xodim: qabul kutayotgan o'quvchilar guruh tugmalari bilan (eng eskisidan, 30 tagacha)
bot.command("yangi", async (ctx) => {
  if (ctx.chat.type !== "private" || !ctx.from) return;
  const result: PendingStudentsResult | null = await api
    .pendingStudents(profileOf(ctx.from))
    .catch((e: unknown) => {
      logError("yangi o'quvchilar", e);
      return null;
    });
  await ctx.reply(pendingReply(result));
});

/** "Yangi o'quvchi" xabaridagi tugma natijasi: qisqa javob, natija qatori, tanlov tugmalari olib tashlanadi */
async function finishCard(ctx: Context, { toast, note }: PickOutcome) {
  await ctx.answerCallbackQuery({ text: toast }).catch((e: unknown) => logError("tugma javobi", e));
  const msg = ctx.callbackQuery?.message;
  if (!note || !msg) return;
  const reply_markup = { inline_keyboard: linkRowsOnly(msg.reply_markup) };
  // T-307: ustoz kartalari boy xabar bo'lib keladi; Telegram rad etgan bo'lsa oddiy matn
  const edit =
    "rich_message" in msg && msg.rich_message
      ? ctx.editMessageText(withRichNote(msg.rich_message, note), { reply_markup })
      : "text" in msg
        ? ctx.editMessageText(withNote(msg, note).text, {
            entities: withNote(msg, note).entities,
            reply_markup,
          })
        : null;
  await edit?.catch((e: unknown) => logError("xabarni yangilash", e));
}

// T-196: ustoz "yangi o'quvchi" xabarida guruhni tanladi: qabul + guruh, xabar natija bilan yangilanadi
bot.callbackQuery(/^ng:/, async (ctx) => {
  const pick = parseNewStudentPick(ctx.callbackQuery.data);
  let result: StudentPickResult | null = null;
  if (pick)
    result = await api.studentPick({ from: profileOf(ctx.from), ...pick }).catch((e: unknown) => {
      logError("guruh tanlash", e);
      return null;
    });
  await finishCard(ctx, pickOutcome(result));
});

// T-221: ustoz o'xshash ismli qo'lda kiritilgan yozuvni tanladi: shu o'quvchiga birlashtiriladi (BR-S10)
bot.callbackQuery(/^nm:/, async (ctx) => {
  const ids = parseNewStudentMerge(ctx.callbackQuery.data);
  let result: StudentMergeResult | null = null;
  if (ids)
    result = await api.studentMerge({ from: profileOf(ctx.from), ...ids }).catch((e: unknown) => {
      logError("birlashtirish", e);
      return null;
    });
  await finishCard(ctx, mergeOutcome(result));
});

// T-305: ustoz ota-ona so'rovi xabarida "Tasdiqlash"ni bosdi: paneldagi bilan bir xil, xabar natija bilan yangilanadi
bot.callbackQuery(/^pa:/, async (ctx) => {
  const linkId = parseParentApprove(ctx.callbackQuery.data);
  let result: ParentApproveResult | null = null;
  if (linkId)
    result = await api.parentApprove({ from: profileOf(ctx.from), linkId }).catch((e: unknown) => {
      logError("ota-onani tasdiqlash", e);
      return null;
    });
  await finishCard(ctx, approveOutcome(result));
});

// T-360 (BR-X01): buyruq bo'lmagan matn ustozga yetadi (ilovadagi "Ustozga yozish" bilan bitta suhbat). Guruhda jim turadi
bot.on("message:text", async (ctx) => {
  if (ctx.chat.type !== "private") return;
  const { text } = ctx.message;
  if (text.startsWith("/")) return void (await ctx.reply(UNKNOWN_COMMAND));
  if (looksLikeKey(text) && (await quick.keyText(ctx, text))) return;
  const r = await api.message(profileOf(ctx.from), text.slice(0, 5000)).catch((e: unknown) => {
    logError("ustozga xabar", e);
    return null;
  });
  await ctx.reply(r ? MESSAGE_REPLIES[r.status] : MESSAGE_FAILED);
});
// T-342: xodimning rasmi testga biriktiriladi; boshqalarniki hozircha yetkazilmaydi, jim qolmaymiz
bot.on(["message:media", "message:document", "message:sticker"], async (ctx) => {
  if (ctx.chat.type === "private") await quick.media(ctx);
});

// T-248: eski bot xabarlaridagi tugmalar (yuqoridagi handler'lar tanimagan): "eskirgan" va tugmalar olib tashlanadi
bot.on("callback_query:data", (ctx) => staleButton(ctx, (e) => logError("eski tugma", e)));

bot.catch((err) => logError("Bot xatosi", err.error));

// Tavsif, buyruqlar va menyu tugmasi (chap pastda "Ilova") har ishga tushishda bir xil holatga keltiriladi (T-248)
setupProfile(bot.api, { brand: env.BRAND_NAME, miniappUrl: env.MINIAPP_URL }).catch((e: unknown) =>
  logError("Bot profili sozlanmadi", e),
);

/** T-195: ilova va disk nazorati: muammo bo'lsa dasturchiga (ALERT_TELEGRAM_IDS) bot orqali */
function startWatch() {
  const ids = env.ALERT_TELEGRAM_IDS.split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (!ids.length || !env.WATCH_INTERVAL_SEC) return;
  const health = `${env.MINIAPP_URL.replace(/\/$/, "")}/api/health`;
  const check = createWatch({
    healthy: async () => (await fetch(health, { signal: AbortSignal.timeout(15_000) })).ok,
    diskPercent: rootDiskPercent,
    send: async (text) => {
      for (const id of ids)
        await bot.api.sendMessage(id, text).catch((e: unknown) => logError("Nazorat xabari", e));
    },
  });
  setInterval(
    () => void check().catch((e: unknown) => logError("Nazorat", e)),
    env.WATCH_INTERVAL_SEC * 1000,
  );
}

startWatch();

// Bot faqat bitta nusxada ishlaydi: ikkinchi nusxa Telegram'dan 409 oladi
void bot.start({ onStart: (me) => console.info(`Bot: @${me.username}`) });

// T-136: docker stop (SIGTERM): joriy xabar ishlovi tugaydi, long polling to'xtaydi; 10 s kutib SIGKILL bo'lmaydi
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => {
    void bot.stop().finally(() => process.exit(0));
  });
