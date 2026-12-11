import type { Logger } from "@nestjs/common";
import type { LinkButton } from "./telegram-transport";

/** E'lon xabari (T-362): rasm bir marta yuklanadi, keyingilariga Telegram bergan fileId bilan ketadi */
export interface PostMessage {
  html: string;
  button?: LinkButton;
  photo?: { bytes: Buffer; type: string } | { fileId: string };
}
/** messageId: keyin qaytarib olish (o'chirish) uchun */
export interface Posted {
  messageId: number;
  fileId: string | null;
}
export interface PostTransport {
  /** null: yetmadi */
  post(chatId: bigint, m: PostMessage): Promise<Posted | null>;
  /** Bot o'zi yuborgan xabarni o'chiradi (Telegram 48 soatgacha ruxsat beradi) */
  remove(chatId: bigint, messageId: number): Promise<boolean>;
}

interface Deps {
  fetchFn: typeof fetch;
  log: Logger;
  /** Tugmalar, reply_markup ko'rinishida */
  markup: (b?: LinkButton) => object;
  /** 429: Telegram aytgan vaqtni kutadi */
  pause: (res: Response) => Promise<void>;
  maxRetries: number;
}

const json = (body: object): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

function request(chatId: bigint, m: PostMessage, markup: object): { method: string; init: RequestInit } {
  const chat_id = chatId.toString();
  if (!m.photo)
    return {
      method: "sendMessage",
      init: json({
        chat_id,
        text: m.html,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        ...markup,
      }),
    };
  if ("fileId" in m.photo)
    return {
      method: "sendPhoto",
      init: json({ chat_id, photo: m.photo.fileId, caption: m.html, parse_mode: "HTML", ...markup }),
    };
  const form = new FormData();
  form.set("chat_id", chat_id);
  form.set("caption", m.html);
  form.set("parse_mode", "HTML");
  for (const [k, v] of Object.entries(markup)) form.set(k, JSON.stringify(v));
  form.set("photo", new Blob([new Uint8Array(m.photo.bytes)], { type: m.photo.type }), "elon");
  return { method: "sendPhoto", init: { method: "POST", body: form } };
}

interface Reply {
  result?: { message_id?: unknown; photo?: { file_id?: string }[] };
}

/** Token URL ichida: logga faqat metod nomi va holat kodi yoziladi */
export function postSender(botToken: string, d: Deps): PostTransport {
  async function call(method: string, init: RequestInit): Promise<Response | null> {
    try {
      for (let attempt = 0; ; attempt++) {
        const res = await d.fetchFn(`https://api.telegram.org/bot${botToken}/${method}`, {
          ...init,
          signal: AbortSignal.timeout(30_000),
        });
        if (res.status === 429 && attempt < d.maxRetries) {
          await d.pause(res);
          continue;
        }
        if (!res.ok && res.status !== 403) d.log.warn(`${method} ${res.status}`);
        return res.ok ? res : null;
      }
    } catch (e) {
      d.log.warn(`${method}: ${e instanceof Error ? e.name : "xato"}`);
      return null;
    }
  }
  return {
    async post(chatId, m) {
      const { method, init } = request(chatId, m, d.markup(m.button));
      const res = await call(method, init);
      const body = (await res?.json().catch(() => null)) as Reply | null | undefined;
      const id = body?.result?.message_id;
      return typeof id === "number"
        ? { messageId: id, fileId: body?.result?.photo?.at(-1)?.file_id ?? null }
        : null;
    },
    async remove(chatId, messageId) {
      const body = json({ chat_id: chatId.toString(), message_id: messageId });
      return (await call("deleteMessage", body)) !== null;
    },
  };
}
