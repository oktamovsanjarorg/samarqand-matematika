import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { studentArchiveBody, studentRestoreBody } from "@samarqand/shared";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { StudentArchiveService } from "./student-archive.service";

/** T-406 (BR-S14): arxivlash va tiklash qarorini faqat ustoz qiladi */
@Roles("TEACHER")
@Controller("admin/students")
export class StudentArchiveController {
  constructor(private readonly archives: StudentArchiveService) {}

  @Post("archive")
  @HttpCode(200)
  archive(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.archives.archive(u.sub, parseBody(studentArchiveBody, body));
  }

  @Post("restore")
  @HttpCode(200)
  restore(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.archives.restore(u.sub, parseBody(studentRestoreBody, body).userIds);
  }
}
