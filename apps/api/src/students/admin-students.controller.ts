import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import {
  adminStudentPatch,
  paymentsHidden,
  STUDENT_FILTERS,
  studentAcceptBody,
  studentBlockBody,
  studentAddInput,
  studentBulkInput,
  studentMergeAdminBody,
  studentPhonesBody,
  type MergeCandidateRow,
  type StudentAcceptResult,
  type StudentMergeDone,
  type StudentFilter,
} from "@samarqand/shared";
import { CurrentUser, JwtUser, Perm, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { MyOfflineService } from "../offline/my-offline.service";
import { AdminStudentsService, parseGroups } from "./admin-students.service";
import { ManualStudentsService } from "./manual-students.service";
import { StudentCardService } from "./student-card.service";
import { StudentMergeService } from "./student-merge.service";
import { StudentPhonesService } from "./student-phones.service";

@Roles("TEACHER", "ASSISTANT")
@Perm("STUDENTS")
@Controller("admin/students")
export class AdminStudentsController {
  constructor(
    private readonly students: AdminStudentsService,
    private readonly card: StudentCardService,
    private readonly manual: ManualStudentsService,
    private readonly merger: StudentMergeService,
    private readonly phones: StudentPhonesService,
    private readonly offline: MyOfflineService,
  ) {}

  /** Bitta o'quvchini oddiy formadan qo'shish (T-240) */
  @Post()
  add(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.manual.add(u.sub, parseBody(studentAddInput, body));
  }

  /** Qo'lda kiritish (T-186): har qatorda "Ism Familiya, telefon" */
  @Post("bulk")
  @HttpCode(200)
  bulk(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.manual.bulk(u.sub, parseBody(studentBulkInput, body));
  }

  /** Qidiruv guruhga qo'shish va offline natijani biriktirishda ham kerak (T-198) */
  @Perm("STUDENTS", "GROUPS")
  @Get()
  list(
    @Query("filter") filter?: string,
    @Query("q") q?: string,
    @Query("group") group?: string,
    @Query("groupIds") groupIds?: string,
  ) {
    const f = STUDENT_FILTERS.includes(filter as StudentFilter) ? (filter as StudentFilter) : "all";
    return this.students.list(f, q?.slice(0, 100), parseGroups([group, groupIds].filter(Boolean).join(",")));
  }

  /** O'quvchi kartasi (T-068). t1218: to'lov statistikasi yashirin yordamchiga to'lov tarixisiz */
  @Get(":id")
  one(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.card.get(id, { payments: !paymentsHidden(u.permissions ?? []) });
  }

  /** Kartadagi offline natija: o'quvchiga ko'rinadigan batafsil natija (har savol, bo'limlar) */
  @Get(":id/offline-results/:resultId")
  offlineResult(@Param("id") id: string, @Param("resultId") resultId: string) {
    return this.offline.staffDetail(id, resultId);
  }

  /** Kartani Excel/PDF qilib yuklash uchun: hamma offline natijalar batafsil */
  @Get(":id/offline-results")
  offlineResults(@Param("id") id: string) {
    return this.offline.staffAll(id);
  }

  /** Qabul qilish (T-185); o'xshash yozuv bo'lsa ham birlashtirilmaydi, buni ustoz o'zi tanlaydi (T-276) */
  @Post(":id/accept")
  @HttpCode(200)
  accept(
    @CurrentUser() u: JwtUser,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<StudentAcceptResult> {
    const { groupId } = parseBody(studentAcceptBody, body ?? {});
    return this.students.accept(u.sub, id, groupId);
  }

  /** T-276 (BR-S10): yangi o'quvchiga ismi o'xshash qo'lda kiritilgan yozuvlar */
  @Get(":id/similar")
  similar(@Param("id") id: string): Promise<MergeCandidateRow[]> {
    return this.merger.similarFor(id);
  }

  /** T-276: ustoz "Shu o'quvchi" ni tanladi: qo'lda kiritilgan yozuv shu o'quvchiga birlashadi */
  @Post(":id/merge")
  @HttpCode(200)
  async merge(
    @CurrentUser() u: JwtUser,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<StudentMergeDone> {
    const done = await this.merger.byStaff(u.sub, id, parseBody(studentMergeAdminBody, body).manualId);
    if (!done) throw new NotFoundException("Yozuv topilmadi: avval birlashtirilgan yoki oʻchirilgan");
    return done;
  }

  /** T-280: o'quvchi va ota-ona telefonlari (ustoz yoki STUDENTS huquqli yordamchi) */
  @Put(":id/phones")
  @HttpCode(204)
  setPhones(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown): Promise<void> {
    return this.phones.set(u.sub, id, parseBody(studentPhonesBody, body));
  }

  @Post(":id/block")
  @HttpCode(200)
  block(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    const b = parseBody(studentBlockBody, body);
    return this.students.block(u.sub, id, b.blocked, b.reason);
  }

  /** O'quvchini o'chirish: faqat ustoz, qabul qilingan bo'lsa ham (BR-S08) */
  @Roles("TEACHER")
  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.students.remove(u.sub, id);
  }

  @Patch(":id")
  update(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.students.update(u.sub, id, parseBody(adminStudentPatch, body));
  }
}
