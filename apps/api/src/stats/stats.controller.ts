import { Controller, Get, Query } from "@nestjs/common";
import { statsMonth } from "@samarqand/shared";
import { Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { PaymentStatsService } from "./payment-stats.service";
import { currentMonth } from "./stats-calc";
import { StatsService } from "./stats.service";

const monthOf = (m: unknown) => (m === undefined ? currentMonth() : parseBody(statsMonth, m));

/** Oy statistikasi (T-162): ustoz va yordamchi; pul ma'lumoti (T-211) faqat ustozga, BR-B05 */
@Roles("TEACHER", "ASSISTANT")
@Controller("admin/stats")
export class StatsController {
  constructor(
    private readonly stats: StatsService,
    private readonly payments: PaymentStatsService,
  ) {}

  @Get()
  get(@Query("month") month: unknown) {
    return this.stats.month(monthOf(month));
  }

  @Get("payments")
  @Roles("TEACHER")
  paymentStats(@Query("month") month: unknown) {
    return this.payments.month(monthOf(month));
  }
}
