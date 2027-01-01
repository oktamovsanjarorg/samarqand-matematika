import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Res } from "@nestjs/common";
import { transferPhotoInput } from "@samarqand/shared";
import type { FastifyReply } from "fastify";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { TransferPhotosService } from "./transfer-photos.service";
import { TransferService } from "./transfer.service";

/** T-408: hamma o'quvchining ma'lumoti bitta faylda, shuning uchun faqat egasi (ustoz) */
@Roles("TEACHER")
@Controller("admin/transfer")
export class TransferController {
  constructor(
    private readonly transfer: TransferService,
    private readonly photos: TransferPhotosService,
  ) {}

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

  /** T-418: nechta rasm va necha faylda */
  @Get("photos")
  photoPlan() {
    return this.photos.plan();
  }

  /** Bitta qism: botdagi chatga (204) yoki brauzerga (zip oqimi) */
  @Post("photos/:part")
  async photoPart(
    @CurrentUser() u: JwtUser,
    @Param("part", ParseIntPipe) part: number,
    @Body() body: unknown,
    @Res() res: FastifyReply,
  ) {
    const { at, to } = parseBody(transferPhotoInput, body);
    if (to === "chat") {
      await this.photos.chat(u.sub, part, at);
      return res.code(204).send();
    }
    const file = await this.photos.file(u.sub, part, at);
    return res
      .code(200)
      .header("content-type", "application/zip")
      .header("content-disposition", `attachment; filename="${file.name}"`)
      .header("cache-control", "no-store")
      .send(file.body);
  }
}
