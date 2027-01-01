import { Logger } from "@nestjs/common";
import { openAsBlob } from "node:fs";
import { postSender, type PostTransport } from "./post-sender";
import type { RichMessage } from "./rich-card";

export interface LinkButton {
  text: string;
  url: string;
  /** Mini App'ni Telegram ichida ochadi (`web_app` tugmasi, T-093); aks holda oddiy havola */
  webApp?: boolean;
}

/** Bot ishlaydigan tugma (callback_data, T-196): bosilganda bot API'ga so'rov yuboradi */
export interface ChoiceButton {
  text: string;
  data: string;
}

/** Tanlov tugmalari (har qator alohida) tepada, havola tugmasi eng pastda */
function markup(b?: LinkButton, choices: ChoiceButton[][] = []) {
  const rows: object[][] = choices.map((r) => r.map((c) => ({ text: c.text, callback_data: c.data })));
  if (b) rows.push([b.webApp ? { text: b.text, web_app: { url: b.url } } : { text: b.text, url: b.url }]);
  return rows.length ? { reply_markup: { inline_keyboard: rows } } : {};
}

/** T-304: HTML vidjetli xabar (Bot API 10.4): kartochka, izoh (caption) va tugma */
export interface WidgetMessage {
  html: string;
  /** Vidjet ostidagi matn (HTML): bildirishnoma va ko'rinmasa ham ma'no shu yerda */
  caption: string;
  button?: LinkButton;
}

/** Yuboriladigan fayl: xotirada yoki diskda (T-418: katta fayl oqim bilan ketadi) */
export type DocumentFile = { name: string } & ({ bytes: Buffer } | { path: string });

/** Telegram'ga xabar yuborish. Testlarda soxta transport bilan almashtiriladi */
export interface TelegramTransport extends PostTransport {
  /** T-306: boy xabar (Bot API 10.1); Telegram rad etsa false (chaqiruvchi oddiy matnga qaytadi) */
  sendRich(
    chatId: bigint,
    rich: RichMessage,
    button?: LinkButton,
    choices?: ChoiceButton[][],
  ): Promise<boolean>;
  /** T-304: vidjet; Telegram rad etsa false (chaqiruvchi oddiy matnga qaytadi) */
  sendWidget(chatId: bigint, w: WidgetMessage): Promise<boolean>;
  send(chatId: bigint, html: string, button?: LinkButton, choices?: ChoiceButton[][]): Promise<boolean>;
  /** T-309: fayl (hujjat): admin yuklab olgan Excel yoki rasm xodimning o'z chatiga */
  sendDocument(chatId: bigint, file: DocumentFile, caption: string): Promise<boolean>;
  /** T-194: rasm (JPEG) va izoh; foydalanuvchi uni chatdan istalgan joyga ulashadi */
  sendPhoto(chatId: bigint, jpeg: Buffer, caption: string): Promise<boolean>;
  /** T-370: shu chatdagi menyu tugmasi (xabar yozish maydoni yonida); app: null bo'lsa botning umumiy tugmasi */
  setMenu(chatId: bigint, app: { text: string; url: string } | null): Promise<boolean>;
  /** Botning @username'i (taklif havolasi uchun, T-143); aniqlanmasa null */
  botUsername(): Promise<string | null>;
}
export const TELEGRAM_TRANSPORT = Symbol("TELEGRAM_TRANSPORT");

/** Hech narsa yubormaydi (NOTIFY_TRANSPORT=off, T-092). Xabar mazmuni logga yozilmaydi */
export const silentTransport: TelegramTransport = {
  send: () => Promise.resolve(false),
  sendRich: () => Promise.resolve(false),
  sendWidget: () => Promise.resolve(false),
  sendPhoto: () => Promise.resolve(false),
  sendDocument: () => Promise.resolve(false),
  post: () => Promise.resolve(null),
  remove: () => Promise.resolve(false),
  setMenu: () => Promise.resolve(false),
  botUsername: () => Promise.resolve(null),
};

type Wait = (ms: number) => Promise<void>;
const sleep: Wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 429 da Telegram aytgan kutish (soniya), bo'lmasa 1 soniya; juda uzun kutish 30 soniya bilan cheklanadi */
async function retryAfterMs(res: Response): Promise<number> {
  const body = (await res.json().catch(() => null)) as { parameters?: { retry_after?: number } } | null;
  const sec = body?.parameters?.retry_after ?? 1;
  return Math.min(Math.max(sec, 1), 30) * 1000;
}

const MAX_RETRIES = 2;
/** Tarmoq uzilishida (fetch TypeError: ulanib bo'lmadi) kutish; xabar Telegram'ga yetmagan, qayta yuborish xavfsiz */
const NET_WAITS = [1000, 3000];

/** Faqat ulanish xatosida qayta urinadi. Timeout'da emas: Telegram xabarni olgan bo'lishi mumkin (ikki marta borardi) */
export async function withNetRetry<T>(fn: () => Promise<T>, wait: Wait): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const ms = NET_WAITS[i];
      if (!(e instanceof TypeError) || ms === undefined) throw e;
      await wait(ms);
    }
  }
}

/** getMe bir marta so'raladi va eslab qolinadi; xato bo'lsa null, keyingi chaqiruvda qayta so'raladi */
function cachedUsername(botToken: string, fetchFn: typeof fetch): () => Promise<string | null> {
  let known: string | null = null;
  return async () => {
    if (known) return known;
    try {
      const res = await fetchFn(`https://api.telegram.org/bot${botToken}/getMe`, {
        signal: AbortSignal.timeout(10_000),
      });
      const body = (await res.json().catch(() => null)) as { result?: { username?: unknown } } | null;
      const name = body?.result?.username;
      known = res.ok && typeof name === "string" && /^\w{5,32}$/.test(name) ? name : null;
    } catch {
      known = null;
    }
    return known;
  };
}

/** T-370: setChatMenuButton. Telegram faqat https manzilni qabul qiladi (lokal panelda so'rov yuborilmaydi) */
function menuSetter(botToken: string, fetchFn: typeof fetch, log: Logger): TelegramTransport["setMenu"] {
  return async (chatId, app) => {
    if (app && !app.url.startsWith("https://")) return false;
    try {
      const res = await fetchFn(`https://api.telegram.org/bot${botToken}/setChatMenuButton`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId.toString(),
          menu_button: app
            ? { type: "web_app", text: app.text, web_app: { url: app.url } }
            : { type: "default" },
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok && res.status !== 403) log.warn(`setChatMenuButton ${res.status}`);
      return res.ok;
    } catch (e) {
      log.warn(`setChatMenuButton: ${e instanceof Error ? e.name : "xato"}`);
      return false;
    }
  };
}

/** sendPhoto (multipart). 403: bot bloklangan yoki /start bosilmagan, odatiy holat */
function photoSender(botToken: string, fetchFn: typeof fetch, log: Logger): TelegramTransport["sendPhoto"] {
  return async (chatId, jpeg, caption) => {
    try {
      const form = new FormData();
      form.set("chat_id", chatId.toString());
      form.set("caption", caption);
      form.set("parse_mode", "HTML");
      form.set("photo", new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }), "natija.jpg");
      const res = await fetchFn(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok && res.status !== 403) log.warn(`sendPhoto ${res.status}`);
      return res.ok;
    } catch (e) {
      log.warn(`sendPhoto: ${e instanceof Error ? e.name : "xato"}`);
      return false;
    }
  };
}

/** T-309: sendDocument (multipart). Fayl nomi Telegram'da shu nom bilan ko'rinadi */
function documentSender(
  botToken: string,
  fetchFn: typeof fetch,
  log: Logger,
): TelegramTransport["sendDocument"] {
  return async (chatId, file, caption) => {
    try {
      const form = new FormData();
      form.set("chat_id", chatId.toString());
      form.set("caption", caption);
      // Diskdagi fayl oqim bilan ketadi: xotiraga to'liq o'qilmaydi
      const body = "path" in file ? await openAsBlob(file.path) : new Blob([new Uint8Array(file.bytes)]);
      form.set("document", body, file.name);
      const res = await fetchFn(`https://api.telegram.org/bot${botToken}/sendDocument`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout("path" in file ? 180_000 : 30_000),
      });
      if (!res.ok && res.status !== 403) log.warn(`sendDocument ${res.status}`);
      return res.ok;
    } catch (e) {
      log.warn(`sendDocument: ${e instanceof Error ? e.name : "xato"}`);
      return false;
    }
  };
}

/** T-304: sendWidget (Bot API 10.4). Xato bo'lsa false: chaqiruvchi oddiy xabar yuboradi */
function widgetSender(botToken: string, fetchFn: typeof fetch, log: Logger): TelegramTransport["sendWidget"] {
  return async (chatId, w) => {
    try {
      const res = await fetchFn(`https://api.telegram.org/bot${botToken}/sendWidget`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId.toString(),
          html: w.html,
          caption: w.caption,
          parse_mode: "HTML",
          ...markup(w.button),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok && res.status !== 403) log.warn(`sendWidget ${res.status}`);
      return res.ok;
    } catch (e) {
      log.warn(`sendWidget: ${e instanceof Error ? e.name : "xato"}`);
      return false;
    }
  };
}

/** T-306: sendRichMessage (Bot API 10.1). Xato bo'lsa false: chaqiruvchi oddiy xabar yuboradi */
function richSender(botToken: string, fetchFn: typeof fetch, log: Logger): TelegramTransport["sendRich"] {
  return async (chatId, rich, button, choices) => {
    try {
      const res = await fetchFn(`https://api.telegram.org/bot${botToken}/sendRichMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: chatId.toString(), rich_message: rich, ...markup(button, choices) }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok && res.status !== 403) log.warn(`sendRichMessage ${res.status}`);
      return res.ok;
    } catch (e) {
      log.warn(`sendRichMessage: ${e instanceof Error ? e.name : "xato"}`);
      return false;
    }
  };
}

/**
 * Bot API orqali yuboradi. Token URL ichida: xato logiga URL yozilmaydi, faqat holat kodi.
 * 429 (juda ko'p so'rov) bo'lsa Telegram aytgan vaqtni kutib qayta urinadi (T-115).
 */
export function botApiTransport(
  botToken: string,
  fetchFn: typeof fetch = fetch,
  wait: Wait = sleep,
): TelegramTransport {
  const log = new Logger("Telegram");
  const post = (chatId: bigint, html: string, button?: LinkButton, choices?: ChoiceButton[][]) =>
    withNetRetry(
      () =>
        fetchFn(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId.toString(),
            text: html,
            parse_mode: "HTML",
            link_preview_options: { is_disabled: true },
            ...markup(button, choices),
          }),
          signal: AbortSignal.timeout(10_000),
        }),
      wait,
    );
  const pause = async (res: Response) => wait(await retryAfterMs(res));
  return {
    ...postSender(botToken, { fetchFn, log, markup, pause, maxRetries: MAX_RETRIES }),
    botUsername: cachedUsername(botToken, fetchFn),
    sendPhoto: photoSender(botToken, fetchFn, log),
    sendDocument: documentSender(botToken, fetchFn, log),
    sendWidget: widgetSender(botToken, fetchFn, log),
    sendRich: richSender(botToken, fetchFn, log),
    setMenu: menuSetter(
      botToken,
      ((url: string, init: RequestInit) => withNetRetry(() => fetchFn(url, init), wait)) as typeof fetch,
      log,
    ),
    async send(chatId, html, button, choices) {
      try {
        for (let attempt = 0; ; attempt++) {
          const res = await post(chatId, html, button, choices);
          if (res.status === 429 && attempt < MAX_RETRIES) {
            await wait(await retryAfterMs(res));
            continue;
          }
          // 403: foydalanuvchi botni bloklagan yoki hali /start bosmagan — bu odatiy holat
          if (!res.ok && res.status !== 403) log.warn(`sendMessage ${res.status}`);
          return res.ok;
        }
      } catch (e) {
        log.warn(`sendMessage: ${e instanceof Error ? e.name : "xato"}`);
        return false;
      }
    },
  };
}

/**
 * Telegram cheklovi: bot sekundiga ~30 xabar (T-115). Ommaviy yuborishda (haftalik ochilishi, e'lon)
 * xabarlar navbat bilan, oraliq saqlab ketadi; aks holda 429 bilan yo'qolardi.
 */
export function rateLimited(
  inner: TelegramTransport,
  perSecond: number,
  clock: { now: () => number; wait: Wait } = { now: Date.now, wait: sleep },
): TelegramTransport {
  const gap = 1000 / perSecond;
  let next = 0;
  const slot = async () => {
    const now = clock.now();
    const at = Math.max(now, next);
    next = at + gap;
    if (at > now) await clock.wait(at - now);
  };
  return {
    async send(chatId, html, button, choices) {
      await slot();
      return inner.send(chatId, html, button, choices);
    },
    async sendPhoto(chatId, jpeg, caption) {
      await slot();
      return inner.sendPhoto(chatId, jpeg, caption);
    },
    async sendDocument(chatId, file, caption) {
      await slot();
      return inner.sendDocument(chatId, file, caption);
    },
    async sendRich(chatId, rich, button, choices) {
      await slot();
      return inner.sendRich(chatId, rich, button, choices);
    },
    async sendWidget(chatId, w) {
      await slot();
      return inner.sendWidget(chatId, w);
    },
    async post(chatId, m) {
      await slot();
      return inner.post(chatId, m);
    },
    async remove(chatId, messageId) {
      await slot();
      return inner.remove(chatId, messageId);
    },
    async setMenu(chatId, app) {
      await slot();
      return inner.setMenu(chatId, app);
    },
    botUsername: () => inner.botUsername(),
  };
}
