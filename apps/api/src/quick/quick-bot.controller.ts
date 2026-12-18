import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import { quickAttachBody, quickTargetsBody } from "@samarqand/shared";
import { Public } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { InternalGuard } from "../staff/internal.guard";
import { QuickBotService } from "./quick-bot.service";

/** T-342: faqat bot chaqiradi; xodim (ustoz yoki "Testlar" huquqli yordamchi) ekanini servis tekshiradi */
@Public()
@UseGuards(InternalGuard)
@Controller("internal")
export class QuickBotController {
  constructor(private readonly bot: QuickBotService) {}

  /** Xodim kalit yoki rasm yubordi: mos testlar ("Qaysi testga biriktiray?"); bo'sh bo'lsa bot jim */
  @Post("quick-targets")
  @HttpCode(200)
  targets(@Body() body: unknown) {
    return this.bot.targets(parseBody(quickTargetsBody, body));
  }

  /** Ro'yxatdagi test tugmasi bosildi: kalit saqlanadi yoki rasmlar sahifa bo'lib qo'shiladi */
  @Post("quick-attach")
  @HttpCode(200)
  attach(@Body() body: unknown) {
    return this.bot.attach(parseBody(quickAttachBody, body));
  }
}
