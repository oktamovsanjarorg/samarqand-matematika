import { BadRequestException, Body, ConflictException, Controller, HttpCode, Post } from "@nestjs/common";
import { MAX_SHARE_CARD_BYTES, SHARE_CARD_ERRORS } from "@samarqand/shared";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { esc, NotifyService } from "../notify/notify.service";

const JPEG = [0xff, 0xd8, 0xff];
const isJpeg = (b: Buffer) => JPEG.every((x, i) => b[i] === x);

/**
 * T-194: natija kartasi (ona tili loyihasidagidek). Karta Mini App'da chiziladi; Telegram ichida faylni
 * yuklab olish yoki Web Share ishlamaydi, shuning uchun bot uni o'quvchining O'Z chatiga rasm qilib
 * yuboradi, u yerdan istalgan joyga ulashadi. Boshqa chatga yuborib bo'lmaydi: "kimga" parametri yo'q.
 */
@Roles("STUDENT")
@Controller("me/share-card")
export class ShareCardController {
  constructor(private readonly notify: NotifyService) {}

  @Post()
  @HttpCode(204)
  async send(@CurrentUser() u: JwtUser, @Body() body: unknown): Promise<void> {
    if (!Buffer.isBuffer(body) || body.length > MAX_SHARE_CARD_BYTES || !isJpeg(body))
      throw new BadRequestException("Rasm notoʻgʻri");
    const link = await this.notify.botLink();
    const caption = `📊 Samarqand matematika maktabi${link ? `\n${esc(link)}` : ""}`;
    if (!(await this.notify.photoToUser(u.sub, body, caption)))
      throw new ConflictException({
        code: SHARE_CARD_ERRORS.BOT_UNREACHABLE,
        message: "Bot rasm yubora olmadi. Botga /start yuboring va qayta urinib koʻring.",
      });
  }
}
