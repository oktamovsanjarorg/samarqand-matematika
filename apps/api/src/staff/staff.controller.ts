import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from "@nestjs/common";
import { staffAdd, staffPermissionsPatch } from "@samarqand/shared";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { StaffService } from "./staff.service";

/** Yordamchilarni faqat ustoz boshqaradi (T-086) */
@Roles("TEACHER")
@Controller("admin/staff")
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Get()
  list() {
    return this.staff.list();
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
