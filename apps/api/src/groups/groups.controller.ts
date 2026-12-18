import { z } from "zod";
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from "@nestjs/common";
import {
  attendanceBatchBody,
  attendanceBody,
  attendanceMonthQuery,
  groupBillingBody,
  groupInput,
  groupMembersBody,
  groupPatch,
  groupPriceBody,
  isoDate,
} from "@samarqand/shared";
import { CurrentUser, JwtUser, Perm, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { AttendanceMonthService } from "./attendance-month.service";
import { AttendanceBatchService } from "./attendance-batch.service";
import { AttendanceService } from "./attendance.service";
import { GroupsService } from "./groups.service";

/** Offline guruhlar: ustoz va yordamchi */
@Roles("TEACHER", "ASSISTANT")
@Perm("GROUPS")
@Controller("admin/groups")
export class GroupsController {
  constructor(
    private readonly groups: GroupsService,
    private readonly attendance: AttendanceService,
    private readonly batch: AttendanceBatchService,
    private readonly month: AttendanceMonthService,
  ) {}

  @Get()
  list() {
    return this.groups.list();
  }

  @Post()
  create(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.groups.create(u.sub, parseBody(groupInput, body));
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.groups.get(id);
  }

  @Patch(":id")
  update(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.groups.update(u.sub, id, parseBody(groupPatch, body));
  }

  /** T-291: guruh narxi tarif kabi faqat ustozda (BR-B05) */
  @Roles("TEACHER")
  @Put(":id/price")
  setPrice(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.groups.setPrice(u.sub, id, parseBody(groupPriceBody, body).priceUzs);
  }

  /** t1218: guruh to'lov turi, narx kabi faqat ustoz (BR-B05) */
  @Roles("TEACHER")
  @Put(":id/billing")
  setBilling(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.groups.setBilling(u.sub, id, parseBody(groupBillingBody, body));
  }

  /** Guruhni o'chirish faqat ustozga (T-188) */
  @Roles("TEACHER")
  @Delete(":id")
  @HttpCode(204)
  destroy(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.groups.destroy(u.sub, id);
  }

  @Post(":id/students")
  add(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.groups.add(u.sub, id, parseBody(groupMembersBody, body).userIds);
  }

  @Delete(":id/students/:userId")
  remove(@CurrentUser() u: JwtUser, @Param("id") id: string, @Param("userId") userId: string) {
    return this.groups.remove(u.sub, id, userId);
  }

  @Get(":id/attendance")
  sheet(@Param("id") id: string, @Query("date") date: unknown) {
    return this.attendance.sheet(id, parseBody(isoDate, date));
  }

  /** Oylik jadval (T-108) */
  @Get(":id/attendance/month")
  monthSheet(@Param("id") id: string, @Query("month") month: unknown) {
    return this.month.get(id, parseBody(attendanceMonthQuery, month));
  }

  /** T-243: belgini olib tashlash */
  @Delete(":id/attendance/:userId")
  unmark(
    @CurrentUser() u: JwtUser,
    @Param("id") id: string,
    @Param("userId") userId: string,
    @Query() q: { date?: unknown; since?: unknown },
  ) {
    const date = parseBody(isoDate, q.date);
    // T-253: varaq ochilganda ko'rilgan belgi vaqti: oraliqda o'zgargan bo'lsa 409
    const since = q.since === undefined ? undefined : parseBody(z.string().datetime(), q.since);
    return this.attendance.unmark(u.sub, id, { userId, date, since });
  }

  /** Oylik jadvaldan ommaviy saqlash: bitta so'rov, bitta tranzaksiya */
  @Put(":id/attendance/batch")
  markBatch(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.batch.apply(u.sub, id, parseBody(attendanceBatchBody, body));
  }

  @Put(":id/attendance")
  mark(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.attendance.mark(u.sub, id, parseBody(attendanceBody, body));
  }
}
