import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  HttpCode,
  Post,
  Query,
} from "@nestjs/common";
import {
  SEND_FILE_MAX_BYTES,
  SEND_FILE_NAME_RE,
  SHARE_CARD_ERRORS,
  TRANSFER_FORMAT,
} from "@samarqand/shared";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { NotifyService } from "../notify/notify.service";

/** Fayl turi nomidan emas, baytlardan ham tekshiriladi: .xlsx zip arxiv (PK..), .png, .pdf va .json o'z belgisi bilan */
const MAGIC: Record<string, number[]> = {
  xlsx: [0x50, 0x4b, 0x03, 0x04],
  png: [0x89, 0x50, 0x4e, 0x47],
  // T-389: "%PDF"
  pdf: [0x25, 0x50, 0x44, 0x46],
  // T-408: faqat Ustoz platformasi fayli, istalgan JSON emas
  json: [...Buffer.from(`{"format":"${TRANSFER_FORMAT}"`)],
};
const matches = (b: Buffer, ext: string) => (MAGIC[ext] ?? [0xff]).every((x, i) => b[i] === x);

/**
 * T-309: admin "yuklab olish" tugmasini bosdi: fayl brauzerda yasaladi va bot uni xodimning O'Z chatiga
 * hujjat qilib yuboradi (Telegram ichida yuklab olish ishlamaydi). Boshqa chatga yuborib bo'lmaydi.
 */
@Roles("TEACHER", "ASSISTANT")
@Controller("admin/me/file")
export class SendFileController {
  constructor(private readonly notify: NotifyService) {}

  @Post()
  @HttpCode(204)
  async send(@CurrentUser() u: JwtUser, @Query("name") name: string | undefined, @Body() body: unknown) {
    const ext = name?.split(".").pop() ?? "";
    if (!name || !SEND_FILE_NAME_RE.test(name)) throw new BadRequestException("Fayl nomi notoʻgʻri");
    if (!Buffer.isBuffer(body) || !body.length || body.length > SEND_FILE_MAX_BYTES || !matches(body, ext))
      throw new BadRequestException("Fayl notoʻgʻri");
    if (!(await this.notify.documentToUser(u.sub, { bytes: body, name }, `📎 ${name}`)))
      throw new ConflictException({
        code: SHARE_CARD_ERRORS.BOT_UNREACHABLE,
        message: "Bot faylni yubora olmadi. Botga /start yuboring va qayta urinib koʻring.",
      });
  }
}
