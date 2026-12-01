import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, UseGuards } from "@nestjs/common";
import {
  PARENT_LINK_STATUSES,
  parentCodeBody,
  parentLinkBody,
  rejectParentBody,
  type ParentLinkStatus,
} from "@samarqand/shared";
import { CurrentUser, JwtUser, Perm, Public, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { InternalGuard } from "../staff/internal.guard";
import { AdminParentsService } from "./admin-parents.service";
import { ChildSummaryService } from "./child-summary.service";
import { ParentLinkService } from "./parent-link.service";

const asStatus = (s?: string) => PARENT_LINK_STATUSES.find((x) => x === s) as ParentLinkStatus | undefined;

@Controller()
export class ParentsController {
  constructor(
    private readonly links: ParentLinkService,
    private readonly summary: ChildSummaryService,
    private readonly admin: AdminParentsService,
  ) {}

  /** Bot: o'quvchi /ota buyrug'i */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/parent-code")
  @HttpCode(200)
  code(@Body() body: unknown) {
    return this.links.codeFor(parseBody(parentCodeBody, body).from);
  }

  /** Bot: ota-ona havola orqali kirib, raqamini ulashdi */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/parent-link")
  @HttpCode(200)
  link(@Body() body: unknown) {
    return this.links.link(parseBody(parentLinkBody, body));
  }

  @Roles("PARENT")
  @Get("me/children")
  children(@CurrentUser() u: JwtUser) {
    return this.links.children(u.sub);
  }

  /** Ota-ona kabineti: tasdiqlangan farzandning faktli holati (T-069, BR-PA01) */
  @Roles("PARENT")
  @Get("me/children/:studentId")
  child(@CurrentUser() u: JwtUser, @Param("studentId") studentId: string) {
    return this.summary.get(u.sub, studentId);
  }

  @Roles("TEACHER", "ASSISTANT")
  @Perm("STUDENTS")
  @Get("admin/parent-links")
  list(@Query("status") status?: string) {
    return this.admin.list(asStatus(status));
  }

  @Roles("TEACHER", "ASSISTANT")
  @Perm("STUDENTS")
  @Post("admin/parent-links/:id/approve")
  @HttpCode(200)
  approve(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.admin.approve(u.sub, id);
  }

  @Roles("TEACHER", "ASSISTANT")
  @Perm("STUDENTS")
  @Post("admin/parent-links/:id/reject")
  @HttpCode(200)
  reject(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.admin.reject(u.sub, id, parseBody(rejectParentBody, body).reason);
  }

  /** Tasdiqlangan ota-onani ajratish (T-207, BR-S09) */
  @Roles("TEACHER", "ASSISTANT")
  @Perm("STUDENTS")
  @Delete("admin/parent-links/:id")
  @HttpCode(204)
  unlink(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.admin.unlink(u.sub, id);
  }
}
