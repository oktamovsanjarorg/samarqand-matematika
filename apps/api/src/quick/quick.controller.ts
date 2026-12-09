import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Put, Res } from "@nestjs/common";
import { quickAnswerBody } from "@samarqand/shared";
import type { FastifyReply } from "fastify";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { QuickResultsService } from "./quick-results.service";
import { QuickService } from "./quick.service";

/** Tez test: o'quvchi (va sinab ko'rish uchun xodim). Ota-onaga yopiq */
@Roles("STUDENT", "TEACHER", "ASSISTANT")
@Controller()
export class QuickController {
  constructor(
    private readonly quick: QuickService,
    private readonly results: QuickResultsService,
  ) {}

  @Get("quick-tests")
  list(@CurrentUser() u: JwtUser) {
    return this.quick.list(u.sub, u.role);
  }

  @Post("quick-tests/:id/start")
  @HttpCode(200)
  start(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.quick.start(u.sub, u.role, id);
  }

  @Get("quick-tests/:id/pages/:n")
  async page(
    @CurrentUser() u: JwtUser,
    @Param("id") id: string,
    @Param("n", ParseIntPipe) n: number,
    @Res() res: FastifyReply,
  ) {
    const r = await this.quick.page(u.sub, u.role, id, n);
    return res.header("Content-Type", r.type).header("Cache-Control", "private, no-store").send(r.body);
  }

  @Get("quick-attempts/:id")
  get(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.quick.get(u.sub, id);
  }

  @Put("quick-attempts/:id/answers/:q")
  @HttpCode(204)
  save(
    @CurrentUser() u: JwtUser,
    @Param("id") id: string,
    @Param("q", ParseIntPipe) q: number,
    @Body() body: unknown,
  ) {
    return this.quick.save(u.sub, id, q, parseBody(quickAnswerBody, body).value || null);
  }

  @Post("quick-attempts/:id/submit")
  @HttpCode(200)
  submit(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.quick.submit(u.sub, id);
  }

  @Get("quick-attempts/:id/result")
  result(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.results.student(u.sub, id);
  }
}
