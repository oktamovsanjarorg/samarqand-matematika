import { keyAnswerCount, type QuickTargetsResult } from "@samarqand/shared";
import type { Bot, CallbackQueryContext, Context } from "grammy";
import type { Message } from "grammy/types";
import { createAttachStore } from "./attach-store";
import { profileOf, type createInternalApi } from "./internal-api";
import { MESSAGE_TEXT_ONLY } from "./messages";
import {
  PDF_HINT,
  attachOutcome,
  menuKeyboard,
  menuText,
  orderTargets,
  parsePick,
  type AttachPayload,
} from "./quick-attach-text";

type Api = ReturnType<typeof createInternalApi>;
type FileItem = { kind: "image"; fileId: string; at: number } | { kind: "pdf" | "other"; at: number };

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
/** Albom (bir nechta rasm) Telegram'dan alohida xabarlar bo'lib keladi: shuncha kutib bitta ro'yxat */
const ALBUM_WAIT_MS = 1500;

/** Botning o'z xabari qayta yuborilgan (masalan natija rasmi): hech narsa so'ralmaydi */
export function fromBot(m: Message, botId: number): boolean {
  const o = m.forward_origin;
  return Boolean(m.via_bot) || (o?.type === "user" && o.sender_user.id === botId);
}

/** Xabardagi fayl: rasm (eng katta o'lcham), PDF yoki boshqa (ovoz, stiker, video...) */
export function fileOf(m: Message): FileItem {
  const at = m.message_id;
  const photo = m.photo?.at(-1);
  if (photo) return { kind: "image", fileId: photo.file_id, at };
  const mime = m.document?.mime_type ?? "";
  if (m.document && IMAGE_TYPES.has(mime)) return { kind: "image", fileId: m.document.file_id, at };
  return { kind: mime === "application/pdf" ? "pdf" : "other", at };
}

type Deps = { api: Api; logError: (where: string, e: unknown) => void };
type Store = ReturnType<typeof createAttachStore>;

/** "Qaysi testga biriktiray?" tugmasi: test tanlandi yoki bekor qilindi */
async function onPick(ctx: CallbackQueryContext<Context>, deps: Deps & { store: Store }) {
  const { api, logError, store } = deps;
  const pick = parsePick(ctx.callbackQuery.data);
  const entry = pick ? store.get(pick.token, ctx.from.id) : null;
  const msg = ctx.callbackQuery.message;
  const close = (note: string) =>
    msg && "text" in msg
      ? ctx.editMessageText(`${msg.text ?? ""}\n\n${note}`, { reply_markup: { inline_keyboard: [] } })
      : null;
  // Eskirgan yoki ikkinchi bosish (birinchisi xabarni yangilagan): xabarga tegilmaydi
  if (!pick || !entry)
    return void (await ctx.answerCallbackQuery({ text: "Eskirgan. Kalit yoki rasmni qayta yuboring" }));
  const testId = pick.index === null ? undefined : entry.testIds[pick.index];
  store.drop(pick.token);
  if (!testId) {
    await ctx.answerCallbackQuery({ text: "Bekor qilindi" });
    return void (await close("✖️ Bekor qilindi")?.catch((e: unknown) => logError("xabarni yangilash", e)));
  }
  // Rasmlarni yuklash uzoq bo'lishi mumkin: tugmaga darhol javob, natija xabarda
  await ctx
    .answerCallbackQuery({ text: "⏳ Biriktirilmoqda…" })
    .catch((e: unknown) => logError("tugma javobi", e));
  const p = entry.payload;
  const body = p.kind === "key" ? { key: p.text } : { fileIds: p.fileIds };
  const result = await api
    .quickAttach({ from: profileOf(ctx.from), testId, ...body })
    .catch((e: unknown) => (logError("testga biriktirish", e), null));
  const out = attachOutcome(result);
  if (!out.note) {
    // Boshqa testni tanlash mumkin: tugmalar qoladi
    store.restore(pick.token, entry);
    return void (await ctx.reply(out.reply ?? out.toast));
  }
  await close(out.note)?.catch((e: unknown) => logError("xabarni yangilash", e));
}

/**
 * T-342: xodim (ustoz yoki "Testlar" huquqli yordamchi) botga kalit yoki test rasmini yuborsa,
 * "Qaysi testga biriktiray?" ro'yxati. Boshqalar uchun avvalgidek: matn ustozga ketadi (BR-X01)
 */
export function quickAttach(bot: Bot, deps: Deps) {
  const { api, logError } = deps;
  const store = createAttachStore();
  const albums = new Map<string, FileItem[]>();

  type Want = { kind: "key"; answers: number } | { kind: "pages" };
  const targets = (ctx: Context, want: Want): Promise<QuickTargetsResult | null> =>
    ctx.from
      ? api.quickTargets({ from: profileOf(ctx.from), ...want }).catch((e: unknown) => {
          logError("testlar roʻyxati", e);
          return null;
        })
      : Promise.resolve(null);

  /** Ro'yxatni ko'rsatadi; xodim bo'lmasa yoki mos test yo'q bo'lsa false (hech narsa so'ralmaydi) */
  async function offer(ctx: Context, r: QuickTargetsResult | null, p: AttachPayload, pdfSkipped = false) {
    if (r?.status !== "ok" || !r.tests.length || !ctx.from) return false;
    const tests = orderTargets(r.tests, p);
    const token = store.put({ userId: ctx.from.id, payload: p, testIds: tests.map((t) => t.id) });
    await ctx.reply(menuText(p, pdfSkipped), {
      reply_markup: { inline_keyboard: menuKeyboard(token, tests, p) },
    });
    return true;
  }

  /**
   * Kalitga o'xshash matn. true: ro'yxat ko'rsatildi; false: xodim emas yoki savollar soni mos test yo'q —
   * matn odatdagidek (ustozga yoki xodimga "panelda javob bering") ishlanadi
   */
  async function keyText(ctx: Context, text: string): Promise<boolean> {
    if (ctx.message && fromBot(ctx.message, ctx.me.id)) return false;
    const answers = keyAnswerCount(text);
    return offer(ctx, await targets(ctx, { kind: "key", answers }), { kind: "key", text, answers });
  }

  /** Xodimga faqat faylsiz qoralama test bo'lsa so'raladi; aks holda jim (natija rasmi va h.k.) */
  async function files(ctx: Context, items: FileItem[]) {
    const r = await targets(ctx, { kind: "pages" });
    if (r?.status === "forbidden") return void (await ctx.reply(MESSAGE_TEXT_ONLY));
    const sorted = [...items].sort((a, b) => a.at - b.at);
    const fileIds = sorted.flatMap((i) => (i.kind === "image" ? [i.fileId] : []));
    const pdf = items.some((i) => i.kind === "pdf");
    if (fileIds.length) return void (await offer(ctx, r, { kind: "pages", fileIds }, pdf));
    // PDF botda sahifaga aylanmaydi: faqat fayli yo'q qoralama kutib turgan bo'lsa eslatiladi
    if (pdf && r?.status === "ok" && r.tests.some((t) => t.pageCount === 0)) await ctx.reply(PDF_HINT);
  }

  /** Rasm, PDF va boshqa fayllar (shaxsiy chatda). Albom bitta ro'yxat bo'lib javob oladi */
  async function media(ctx: Context) {
    const m = ctx.message;
    if (!m) return;
    const item: FileItem = fromBot(m, ctx.me.id) ? { kind: "other", at: m.message_id } : fileOf(m);
    const group = m.media_group_id;
    if (!group) return files(ctx, [item]);
    const list = albums.get(group);
    if (list) return void list.push(item);
    albums.set(group, [item]);
    setTimeout(() => {
      const all = albums.get(group) ?? [];
      albums.delete(group);
      files(ctx, all).catch((e: unknown) => logError("albom", e));
    }, ALBUM_WAIT_MS);
  }

  bot.callbackQuery(/^qa:/, (ctx) => onPick(ctx, { ...deps, store }));

  return { keyText, media };
}
