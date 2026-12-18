import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, UseGuards } from "@nestjs/common";
import {
  PARENT_LINK_STATUSES,
  parentApproveBody,
  parentCodeBody,
  parentLinkBody,
  parentPreviewBody,
  rejectParentBody,
  type ParentLinkStatus,
} from "@samarqand/shared";
import { CurrentUser, JwtUser, Perm, Public, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { InternalGuard } from "../staff/internal.guard";
import { AdminParentsService } from "./admin-parents.service";
import { ChildProgressService } from "./child-progress.service";
import { ChildSummaryService } from "./child-summary.service";
import { ParentApproveService } from "./parent-approve.service";
import { ParentInviteService } from "./parent-invite.service";
import { ParentLinkService } from "./parent-link.service";

const asStatus = (s?: string) => PARENT_LINK_STATUSES.find((x) => x === s) as ParentLinkStatus | undefined;

@Controller()
export class ParentsController {
  constructor(
    private readonly links: ParentLinkService,
    private readonly summary: ChildSummaryService,
    private readonly progress: ChildProgressService,
    private readonly admin: AdminParentsService,
    private readonly invite: ParentInviteService,
    private readonly approver: ParentApproveService,
  ) {}

  /** Bot: o'quvchi /ota buyrug'i */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/parent-code")
  @HttpCode(200)
  code(@Body() body: unknown) {
    return this.links.codeFor(parseBody(parentCodeBody, body).from);
  }

  /** Bot: ota-ona havolani ochdi, "...ning ota-onasimisiz?" uchun ism (T-231) */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/parent-preview")
  @HttpCode(200)
  preview(@Body() body: unknown) {
    const { code, from } = parseBody(parentPreviewBody, body);
    return this.invite.preview(code, from);
  }

  /** Bot: ota-ona havola orqali kirib, raqamini ulashdi */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/parent-link")
  @HttpCode(200)
  link(@Body() body: unknown) {
    return this.links.link(parseBody(parentLinkBody, body));
  }

  /** Bot: xodim ota-ona so'rovi xabaridagi "Tasdiqlash" tugmasini bosdi (T-305) */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/parent-approve")
  @HttpCode(200)
  approveFromBot(@Body() body: unknown) {
    return this.approver.approve(parseBody(parentApproveBody, body));
  }

  /** R-02: ilovadagi "Telegram'da yuborish": o'quvchining o'z ota-ona havolasi (/ota bilan bir xil) */
  @Roles("STUDENT")
  @Get("me/parent-invite")
  myInvite(@CurrentUser() u: JwtUser) {
    return this.invite.forStudent(u.sub);
  }

  @Roles("PARENT")
  @Get("me/children")
  children(@CurrentUser() u: JwtUser) {
    return this.links.children(u);
  }

  /** Ota-ona kabineti: tasdiqlangan farzandning faktli holati (T-069, BR-PA01) */
  @Roles("PARENT")
  @Get("me/children/:studentId")
  child(@CurrentUser() u: JwtUser, @Param("studentId") studentId: string) {
    return this.summary.get(u, studentId);
  }

  /** Farzandning haftalar va oylar bo'yicha o'sishi (T-350, BR-PA02) */
  @Roles("PARENT")
  @Get("me/children/:studentId/progress")
  childProgress(@CurrentUser() u: JwtUser, @Param("studentId") studentId: string) {
    return this.progress.get(u, studentId);
  }

  /** O'quvchi kartasi: ustoz nusxalab ota-onaga yuboradigan havola (T-231) */
  @Roles("TEACHER", "ASSISTANT")
  @Perm("STUDENTS")
  @Get("admin/students/:id/parent-invite")
  inviteFor(@Param("id") id: string) {
    return this.invite.forStudent(id);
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
