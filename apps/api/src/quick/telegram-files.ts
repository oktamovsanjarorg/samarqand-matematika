import { Inject, Injectable } from "@nestjs/common";
import { ENV, type Env } from "../config/env";

/** Botdan keladigan sahifa rasmi shu hajmdan oshmaydi (Telegram bot o'zi 20 MB gacha beradi) */
export const BOT_FILE_MAX_BYTES = 10 * 1024 * 1024;

/**
 * T-342: xodim botga yuborgan faylni Telegram'dan yuklab olish (getFile → file_path → bayt).
 * Testlarda soxtasi bilan almashtiriladi. Token logga va xatoga tushmaydi
 */
@Injectable()
export class TelegramFiles {
  constructor(@Inject(ENV) private readonly env: Env) {}

  /** Topilmasa, katta bo'lsa yoki tarmoq xatosida null */
  async download(fileId: string): Promise<Buffer | null> {
    const base = `https://api.telegram.org`;
    const token = this.env.BOT_TOKEN;
    try {
      const meta = await fetch(`${base}/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`, {
        signal: AbortSignal.timeout(10_000),
      });
      const info = (await meta.json()) as {
        ok: boolean;
        result?: { file_path?: string; file_size?: number };
      };
      const path = info.result?.file_path;
      if (!info.ok || !path || (info.result?.file_size ?? 0) > BOT_FILE_MAX_BYTES) return null;
      const res = await fetch(`${base}/file/bot${token}/${path}`, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) return null;
      const body = Buffer.from(await res.arrayBuffer());
      return body.length <= BOT_FILE_MAX_BYTES ? body : null;
    } catch {
      return null;
    }
  }
}
