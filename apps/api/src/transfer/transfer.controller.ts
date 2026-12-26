import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { TransferService } from "./transfer.service";

/** T-408: hamma o'quvchining ma'lumoti bitta faylda, shuning uchun faqat egasi (ustoz) */
@Roles("TEACHER")
@Controller("admin/transfer")
export class TransferController {
  constructor(private readonly transfer: TransferService) {}

  /** Faylga nechta yozuv tushishi */
  @Get()
  counts() {
    return this.transfer.counts();
  }

  /** Faylning o'zi. POST: har yuklash jurnalga yoziladi */
  @Post()
  @HttpCode(200)
  download(@CurrentUser() u: JwtUser) {
    return this.transfer.download(u.sub);
  }
}
