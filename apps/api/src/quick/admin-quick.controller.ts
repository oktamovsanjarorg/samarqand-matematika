import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put, Res } from "@nestjs/common";
import { quickFromBankInput, quickKeyBody, quickTestInput } from "@samarqand/shared";
import type { FastifyReply } from "fastify";
import { CurrentUser, JwtUser, Perm, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { AdminQuickService } from "./admin-quick.service";
import { QuickBankService } from "./quick-bank.service";
import { QuickResultsService } from "./quick-results.service";

/** Tez test (T-334): ustoz va TESTS huquqli yordamchi */
@Roles("TEACHER", "ASSISTANT")
@Perm("TESTS")
@Controller("admin/quick-tests")
export class AdminQuickController {
  constructor(
    private readonly quick: AdminQuickService,
    private readonly results: QuickResultsService,
    private readonly bank: QuickBankService,
  ) {}

  @Get()
  list() {
    return this.quick.list();
  }

  @Post()
  create(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.quick.create(u.sub, parseBody(quickTestInput, body));
  }

  /** T-343: savollar bankidan mavzu va qiyinlik bo'yicha N ta savol */
  @Post("from-bank")
  fromBank(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.bank.create(u.sub, parseBody(quickFromBankInput, body));
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.quick.get(id);
  }

  @Put(":id")
  update(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.quick.update(u.sub, id, parseBody(quickTestInput, body));
  }

  @Put(":id/key")
  setKey(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.quick.setKey(u.sub, id, parseBody(quickKeyBody, body).key);
  }

  @Post(":id/publish")
  @HttpCode(200)
  publish(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.quick.publish(u.sub, id);
  }

  @Post(":id/unpublish")
  @HttpCode(200)
  unpublish(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.quick.unpublish(u.sub, id);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.quick.remove(u.sub, id);
  }

  @Get(":id/results")
  resultsOf(@Param("id") id: string) {
    return this.results.admin(id);
  }

  @Get(":id/attempts/:attemptId")
  sheetOf(@Param("id") id: string, @Param("attemptId") attemptId: string) {
    return this.results.sheet(id, attemptId);
  }

  /** Sahifa rasmi: tana xom bayt (image/jpeg, png, webp) */
  @Post(":id/pages")
  addPage(@Param("id") id: string, @Body() body: unknown) {
    return this.quick.addPage(id, body);
  }

  @Delete(":id/pages/:n")
  removePage(@Param("id") id: string, @Param("n", ParseIntPipe) n: number) {
    return this.quick.removePage(id, n);
  }

  @Get(":id/pages/:n")
  async page(@Param("id") id: string, @Param("n", ParseIntPipe) n: number, @Res() res: FastifyReply) {
    const r = await this.quick.page(id, n);
    return res.header("Content-Type", r.type).header("Cache-Control", "private, no-store").send(r.body);
  }
}
