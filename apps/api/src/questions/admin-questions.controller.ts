import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { questionImportInput, questionInput, questionSearch, wordToCsv } from "@samarqand/shared";
import { CurrentUser, JwtUser, Perm, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { AdminQuestionsService } from "./admin-questions.service";
import { QuestionImportService } from "./question-import.service";
import { docxToMarkdown } from "./word-convert";

/** Savollar banki: ustoz va yordamchi */
@Roles("TEACHER", "ASSISTANT")
@Perm("CONTENT")
@Controller("admin")
export class AdminQuestionsController {
  constructor(
    private readonly questions: AdminQuestionsService,
    private readonly importer: QuestionImportService,
  ) {}

  @Get("topics/:id/questions")
  list(@Param("id") topicId: string) {
    return this.questions.list(topicId);
  }

  @Post("topics/:id/questions")
  create(@CurrentUser() u: JwtUser, @Param("id") topicId: string, @Body() body: unknown) {
    return this.questions.create(u.sub, topicId, parseBody(questionInput, body));
  }

  /** Excel (CSV) dan import (T-100): dryRun bilan oldindan ko'rish */
  @Post("topics/:id/questions/import")
  @HttpCode(200)
  import(@CurrentUser() u: JwtUser, @Param("id") topicId: string, @Body() body: unknown) {
    return this.importer.run(u.sub, topicId, parseBody(questionImportInput, body));
  }

  /**
   * Word'dan import (T-026): tana xom .docx (DOCX_TYPE), ?dryRun=1 bilan oldindan ko'rish. Savollar CSV ga
   * aylanib Excel importi orqali o'tadi; qator raqami = savol tartibi + 1
   */
  @Post("topics/:id/questions/import-word")
  @HttpCode(200)
  async importWord(
    @CurrentUser() u: JwtUser,
    @Param("id") topicId: string,
    @Query("dryRun") dryRun: string | undefined,
    @Body() body: unknown,
  ) {
    if (!Buffer.isBuffer(body) || body.length === 0) throw new BadRequestException("Word faylini yuboring");
    const { csv, count } = wordToCsv(await docxToMarkdown(body));
    if (!count)
      throw new BadRequestException("Faylda raqamlangan savol topilmadi: «1.», «2.» bilan boshlang");
    return this.importer.run(u.sub, topicId, { csv, dryRun: dryRun === "1" });
  }

  /** Mavzudagi barcha qoralamalarni nashr qilish (T-103) */
  @Post("topics/:id/questions/publish")
  @HttpCode(200)
  publishAll(@CurrentUser() u: JwtUser, @Param("id") topicId: string) {
    return this.questions.publishAll(u.sub, topicId);
  }

  @Get("questions")
  search(@Query() query: unknown) {
    return this.questions.search(parseBody(questionSearch, query).q);
  }

  @Get("questions/:id")
  get(@Param("id") id: string) {
    return this.questions.get(id);
  }

  @Put("questions/:id")
  replace(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.questions.replace(u.sub, id, parseBody(questionInput, body));
  }

  @Delete("questions/:id")
  @HttpCode(204)
  remove(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.questions.remove(u.sub, id);
  }
}
