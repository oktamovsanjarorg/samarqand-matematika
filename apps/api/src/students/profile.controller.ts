import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  fullNameBody,
  pendingStudentsBody,
  studentMergeBody,
  phoneMatchAnswer,
  studentPickBody,
  userPhoneBody,
} from "@samarqand/shared";
import { CurrentUser, JwtUser, OpenToGroupless, Public, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { InternalGuard } from "../staff/internal.guard";
import { MySchoolService } from "./my-school.service";
import { PendingStudentsService } from "./pending-students.service";
import { ProfileService } from "./profile.service";
import { StudentMergeService } from "./student-merge.service";
import { StudentPickService } from "./student-pick.service";

@Controller()
export class ProfileController {
  constructor(
    private readonly profile: ProfileService,
    private readonly school: MySchoolService,
    private readonly picker: StudentPickService,
    private readonly pending: PendingStudentsService,
    private readonly merger: StudentMergeService,
  ) {}

  /** Guruh, ota-ona holati, davomat (T-065) */
  @Get("me/school")
  @Roles("STUDENT")
  mySchool(@CurrentUser() u: JwtUser) {
    return this.school.get(u.sub);
  }

  @Get("me/profile")
  @OpenToGroupless()
  my(@CurrentUser() u: JwtUser) {
    return this.profile.my(u.sub, u.role);
  }

  @Post("me/name")
  @OpenToGroupless()
  @HttpCode(200)
  setName(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.profile.setName(u.sub, u.role, parseBody(fullNameBody, body).fullName);
  }

  /** T-224: raqam ro'yxatdagi yozuvga mos keldi, o'quvchi kimligini tanladi */
  @Post("me/phone-match")
  @Roles("STUDENT")
  @OpenToGroupless()
  @HttpCode(200)
  answerMatch(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.profile.answerMatch(u.sub, parseBody(phoneMatchAnswer, body));
  }

  /** Faqat bot chaqiradi: foydalanuvchi raqamini ulashdi */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/user-phone")
  @HttpCode(200)
  phone(@Body() body: unknown) {
    return this.profile.savePhone(parseBody(userPhoneBody, body));
  }

  /** Faqat bot chaqiradi: xodim "yangi o'quvchi" xabarida guruh tugmasini bosdi (T-196) */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/student-pick")
  @HttpCode(200)
  pick(@Body() body: unknown) {
    return this.picker.pick(parseBody(studentPickBody, body));
  }

  /** Faqat bot chaqiradi: xodim "Birlashtirish" tugmasini bosdi (T-221, BR-S10) */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/student-merge")
  @HttpCode(200)
  merge(@Body() body: unknown) {
    return this.merger.merge(parseBody(studentMergeBody, body));
  }

  /** Faqat bot chaqiradi: xodimning /yangi buyrug'i (T-197) */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/pending-students")
  @HttpCode(200)
  pendingStudents(@Body() body: unknown) {
    return this.pending.send(parseBody(pendingStudentsBody, body).from.id);
  }
}
