import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import { userSeenBody } from "@samarqand/shared";
import { Public } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { InternalGuard } from "../staff/internal.guard";
import { UsersService } from "./users.service";

/** T-298: bot /start bosilganda foydalanuvchini yozadi (Mini App ochilmagan bo'lsa ham "Yangi"da ko'rinadi) */
@Controller()
export class UserSeenController {
  constructor(private readonly users: UsersService) {}

  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/user-seen")
  @HttpCode(200)
  async seen(@Body() body: unknown) {
    const u = await this.users.upsertFromTelegram(parseBody(userSeenBody, body).from);
    return { role: u.role };
  }
}
