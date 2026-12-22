import { Body, Controller, Get, HttpCode, Post } from "@nestjs/common";
import { studyingBody } from "@samarqand/shared";
import { CurrentUser, JwtUser, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { DebtReviewService } from "./debt-review.service";

/** T-406 (BR-B14): uzoq qarzdorlarni ko'rib chiqish, faqat ustoz */
@Roles("TEACHER")
@Controller("admin/payments/review")
export class DebtReviewController {
  constructor(private readonly review: DebtReviewService) {}

  @Get()
  list() {
    return this.review.list();
  }

  @Post("studying")
  @HttpCode(200)
  studying(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    const b = parseBody(studyingBody, body);
    return this.review.studying(u.sub, b.userIds, b.studying);
  }
}
