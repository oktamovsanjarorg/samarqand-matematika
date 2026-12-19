import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import { STAFF_ROLES, userSeenBody } from "@samarqand/shared";
import { Public } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { AccessService } from "../access/access.service";
import { NotifyService } from "../notify/notify.service";
import { InternalGuard } from "../staff/internal.guard";
import { UsersService } from "./users.service";

/** T-298: bot /start bosilganda foydalanuvchini yozadi (Mini App ochilmagan bo'lsa ham "Yangi"da ko'rinadi) */
@Controller()
export class UserSeenController {
  constructor(
    private readonly users: UsersService,
    private readonly notify: NotifyService,
    private readonly access: AccessService,
  ) {}

  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/user-seen")
  @HttpCode(200)
  async seen(@Body() body: unknown) {
    const u = await this.users.upsertFromTelegram(parseBody(userSeenBody, body).from);
    // T-370: xodimga /start javobidagi tugma panelni to'g'ridan-to'g'ri ochadi
    const staff = !u.isBlocked && STAFF_ROLES.includes(u.role);
    // t1218: guruhsiz o'quvchiga /start javobida ilova tugmasi emas, "ustoz tasdiqlashini kuting" matni chiqadi
    const member = u.role !== "STUDENT" || (await this.access.isMemberStudent(u.id));
    return { role: u.role, panelUrl: staff ? this.notify.panelUrl() : null, member };
  }
}
