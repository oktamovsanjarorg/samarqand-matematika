import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from "@nestjs/common";
import { botMessageBody, messageInput, THREAD_FILTERS, type ThreadFilter } from "@samarqand/shared";
import { CurrentUser, JwtUser, OpenToGroupless, Perm, Public, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { InternalGuard } from "../staff/internal.guard";
import { AdminMessagesService } from "./admin-messages.service";
import { MessagesService } from "./messages.service";

/** Ustoz bilan yozishma, o'quvchi va ota-ona tomoni (T-358) */
@Controller()
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Roles("STUDENT", "PARENT")
  @OpenToGroupless()
  @Get("me/messages")
  mine(@CurrentUser() u: JwtUser) {
    return this.messages.mine(u.sub);
  }

  @Roles("STUDENT", "PARENT")
  @OpenToGroupless()
  @Post("me/messages")
  @HttpCode(200)
  send(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.messages.send(u, parseBody(messageInput, body).text);
  }

  /** Faqat bot chaqiradi: shaxsiy chatga yozilgan oddiy matn */
  @Public()
  @UseGuards(InternalGuard)
  @Post("internal/message")
  @HttpCode(200)
  async fromBot(@Body() body: unknown) {
    const b = parseBody(botMessageBody, body);
    return { status: await this.messages.fromBot(b.from, b.text) };
  }
}

@Roles("TEACHER", "ASSISTANT")
@Perm("STUDENTS")
@Controller("admin/messages")
export class AdminMessagesController {
  constructor(private readonly messages: AdminMessagesService) {}

  @Get()
  list(@Query("filter") filter?: string, @Query("q") q?: string) {
    const f = THREAD_FILTERS.find((x): x is ThreadFilter => x === filter) ?? "all";
    return this.messages.list(f, q);
  }

  /** T-383: "Yangi xabar": botdagi o'quvchi yoki ota-onani qidirish */
  @Get("people")
  people(@Query("q") q?: string) {
    return this.messages.people(q ?? "");
  }

  @Get(":userId")
  thread(@Param("userId") userId: string) {
    return this.messages.thread(userId);
  }

  @Post(":userId")
  @HttpCode(200)
  reply(@CurrentUser() u: JwtUser, @Param("userId") userId: string, @Body() body: unknown) {
    return this.messages.reply(u.sub, userId, parseBody(messageInput, body).text);
  }

  @Post(":userId/handled")
  @HttpCode(200)
  handled(@Param("userId") userId: string) {
    return this.messages.handled(userId);
  }
}
