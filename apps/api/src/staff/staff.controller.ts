import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";
import { incomeMonth, staffAdd, staffPermissionsPatch } from "@samarqand/shared";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { StaffCardService } from "./staff-card.service";
import { StaffService } from "./staff.service";

const currentMonth = () => new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 7);

/** Yordamchilarni faqat ustoz boshqaradi (T-086) */
@Roles("TEACHER")
@Controller("admin/staff")
export class StaffController {
  constructor(
    private readonly staff: StaffService,
    private readonly cards: StaffCardService,
  ) {}

  @Get()
  list() {
    return this.staff.list();
  }

  /** t1218: bitta xodim kartasi va shu oydagi ishi (?month=YYYY-MM, bo'lmasa joriy oy) */
  @Get(":id/card")
  card(@Param("id") id: string, @Query("month") month: unknown) {
    return this.cards.card(id, parseBody(incomeMonth, month ?? currentMonth()));
  }

  @Post()
  @HttpCode(200)
  add(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    const b = parseBody(staffAdd, body);
    return this.staff.add(u.sub, b.userId, b.permissions);
  }

  /** T-198: yordamchining bo'limlari */
  @Patch(":id")
  permissions(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.staff.setPermissions(u.sub, id, parseBody(staffPermissionsPatch, body).permissions);
  }

  @Delete(":id")
  remove(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.staff.remove(u.sub, id);
  }
}
