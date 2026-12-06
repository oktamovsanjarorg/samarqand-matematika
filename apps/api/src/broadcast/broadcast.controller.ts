import { Body, Controller, Delete, Get, HttpCode, Param, Post } from "@nestjs/common";
import { broadcastInput, broadcastSchedule } from "@samarqand/shared";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { BroadcastScheduleService } from "./broadcast-schedule.service";
import { BroadcastService } from "./broadcast.service";

/** E'lonni faqat ustoz yuboradi: hamma o'quvchi va ota-onaga ketadigan xabar (T-116) */
@Roles("TEACHER")
@Controller("admin/broadcast")
export class BroadcastController {
  constructor(
    private readonly broadcast: BroadcastService,
    private readonly schedule: BroadcastScheduleService,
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
    return this.broadcast.history();
  }

  @Post()
  @HttpCode(200)
  send(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.broadcast.send(u.sub, parseBody(broadcastInput, body));
  }
}
