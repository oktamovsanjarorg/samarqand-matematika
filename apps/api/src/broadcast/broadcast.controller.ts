import { Body, Controller, Delete, Get, HttpCode, Param, Post, Res } from "@nestjs/common";
import { broadcastInput, broadcastSchedule, broadcastTest } from "@samarqand/shared";
import type { FastifyReply } from "fastify";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { BroadcastScheduleService } from "./broadcast-schedule.service";
import { BroadcastHistoryService } from "./broadcast-history.service";
import { BroadcastPhotos } from "./broadcast-photos.service";
import { BroadcastService } from "./broadcast.service";

/** E'lonni faqat ustoz yuboradi: hamma o'quvchi va ota-onaga ketadigan xabar (T-116) */
@Roles("TEACHER")
@Controller("admin/broadcast")
export class BroadcastController {
  constructor(
    private readonly broadcast: BroadcastService,
    private readonly schedule: BroadcastScheduleService,
    private readonly past: BroadcastHistoryService,
    private readonly photos: BroadcastPhotos,
  ) {}

  /** T-289: yuborilishini kutayotgan e'lonlar, eng yaqini birinchi */
  @Get("scheduled")
  scheduled() {
    return this.schedule.list();
  }

  @Post("scheduled")
  plan(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.schedule.create(u.sub, parseBody(broadcastSchedule, body));
  }

  @Delete("scheduled/:id")
  @HttpCode(204)
  cancel(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.schedule.cancel(u.sub, id);
  }

  @Get()
  history() {
    return this.past.list();
  }

  /** T-362: tana rasm baytlari; e'londa javobdagi nom beriladi */
  @Post("photo")
  addPhoto(@Body() body: unknown) {
    return this.photos.add(body);
  }

  @Get("photo/:name")
  async photo(@Param("name") name: string, @Res() res: FastifyReply) {
    const r = await this.photos.read(name);
    return res.header("Content-Type", r.type).header("Cache-Control", "private, no-store").send(r.bytes);
  }

  /** "Menga sinov" */
  @Post("test")
  @HttpCode(200)
  test(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.broadcast.test(u.sub, parseBody(broadcastTest, body));
  }

  @Get(":id/deliveries")
  deliveries(@Param("id") id: string) {
    return this.past.deliveries(id);
  }

  /** Yuborilgan xabarlarni hammaning chatidan o'chirish */
  @Post(":id/recall")
  @HttpCode(200)
  recall(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.past.recall(u.sub, id);
  }

  @Post()
  @HttpCode(200)
  send(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.broadcast.send(u.sub, parseBody(broadcastInput, body));
  }
}
