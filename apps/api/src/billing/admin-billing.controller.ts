import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from "@nestjs/common";
import {
  billingOptionsInput,
  cardInput,
  cashPaymentBody,
  paidUntilBody,
  debtRemindInput,
  followUpInput,
  ERROR_CODES,
  incomeMonth,
  PAYMENT_STATUSES,
  paymentsHidden,
  PAYMENT_STUDENT_FILTERS,
  planInput,
  rejectPaymentBody,
  studentPricingBody,
  type PaymentStatus,
  type PaymentStudentFilter,
} from "@samarqand/shared";
import type { FastifyReply } from "fastify";
import { CurrentUser, JwtUser, Perm, Roles } from "../auth/decorators";
import { parseBody } from "../common/zod";
import { AdminPaymentsService } from "./admin-payments.service";
import { CashPaymentsService } from "./cash-payments.service";
import { DebtorsService } from "./debtors.service";
import { ForecastService } from "./forecast.service";
import { IncomeService } from "./income.service";
import { PaidUntilService } from "./paid-until.service";
import { PaymentStudentsService } from "./payment-students.service";
import { PlansService } from "./plans.service";
import { StudentPricingService } from "./student-pricing.service";

const asStatus = (s?: string): PaymentStatus =>
  PAYMENT_STATUSES.includes(s as PaymentStatus) ? (s as PaymentStatus) : "PENDING";
const asFilter = (s?: string): PaymentStudentFilter =>
  PAYMENT_STUDENT_FILTERS.includes(s as PaymentStudentFilter) ? (s as PaymentStudentFilter) : "all";

const HIDDEN = { code: ERROR_CODES.NO_PERMISSION, message: "Oʻquvchini qidiring: toʻlovlar roʻyxati yopiq" };

/** BR-B05: cheklarni ustoz va yordamchi tekshiradi; tarif va karta faqat ustozda */
@Controller("admin")
export class AdminBillingController {
  constructor(
    private readonly payments: AdminPaymentsService,
    private readonly plans: PlansService,
    private readonly income: IncomeService,
    private readonly cash: CashPaymentsService,
    private readonly students: PaymentStudentsService,
    private readonly debtors: DebtorsService,
    private readonly forecast: ForecastService,
    private readonly pricing: StudentPricingService,
    private readonly paidUntil: PaidUntilService,
  ) {}

  /**
   * To'lovlar sahifasidagi o'quvchilar (T-220): obuna holati, oxirgi to'lov, qidiruv. t1218: faqat naqd huquqli
   * yordamchiga (to'lov statistikasi yashirin) faqat qidiruv, oxirgi to'lov va qarz ishlarisiz
   */
  @Get("payments/students")
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS", "CASH")
  studentList(@CurrentUser() u: JwtUser, @Query("filter") filter?: string, @Query("q") q?: string) {
    if (!paymentsHidden(u.permissions ?? [])) return this.students.list(asFilter(filter), q);
    if (!q?.trim()) throw new ForbiddenException(HIDDEN);
    return this.students.list("all", q, { hidden: true });
  }

  /** Qarzdor bilan ishlash (T-361, BR-B10): qo'ng'iroq, va'da yoki sabab */
  @Post("payments/students/:id/follow-ups")
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS")
  followUp(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.debtors.add(u.sub, id, parseBody(followUpInput, body));
  }

  /** Tanlangan qarzdorlarga va ota-onalariga bot eslatmasi */
  @Post("payments/remind")
  @HttpCode(200)
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS")
  remind(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.debtors.remind(u.sub, parseBody(debtRemindInput, body).userIds);
  }

  /** Naqd to'lovni qayd etish (BR-B09): ustoz va to'lov yoki faqat naqd (t1218) huquqi bor yordamchi */
  @Post("students/:id/cash-payments")
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS", "CASH")
  recordCash(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.cash.record(u.sub, id, parseBody(cashPaymentBody, body));
  }

  /** Naqd oynasidagi summa va muddat (BR-B13): to'lov yozilganda ham shu hisob */
  @Get("students/:id/cash-quote")
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS", "CASH")
  cashQuote(@Param("id") id: string, @Query("planId") planId = "") {
    return this.cash.quote(id, planId);
  }

  /** T-398 (BR-B12): bepul yoki chegirma; narx kabi faqat ustoz (BR-B05) */
  @Put("students/:id/pricing")
  @HttpCode(204)
  @Roles("TEACHER")
  async setPricing(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    await this.pricing.set(u.sub, id, parseBody(studentPricingBody, body));
  }

  /** t1218: "sanadan sanagacha" guruhda to'langan sanani tahrirlash (sabab bilan, auditga); faqat ustoz */
  @Put("students/:id/paid-until")
  @HttpCode(204)
  @Roles("TEACHER")
  async setPaidUntil(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    await this.paidUntil.set(u.sub, id, parseBody(paidUntilBody, body));
  }

  @Get("payments")
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS")
  list(@Query("status") status?: string) {
    return this.payments.list(asStatus(status));
  }

  /** Oylik tushum faqat ustozga (BR-B05: pul va tarif ustozda) */
  @Get("income")
  @Roles("TEACHER")
  incomeOf(@Query("month") month: unknown) {
    return this.income.month(parseBody(incomeMonth, month));
  }

  /** T-364: oy oxirigacha kutilayotgan tushum, faqat ustozga (BR-B05, BR-B11) */
  @Get("income/forecast")
  @Roles("TEACHER")
  incomeForecast() {
    return this.forecast.get();
  }

  @Get("payments/:id/receipt")
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS")
  async receipt(@Param("id") id: string, @Res() res: FastifyReply) {
    const r = await this.payments.receipt(id);
    return res.header("Content-Type", r.type).header("Cache-Control", "private, no-store").send(r.body);
  }

  @Post("payments/:id/approve")
  @HttpCode(200)
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS")
  approve(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.payments.approve(u.sub, id);
  }

  @Post("payments/:id/reject")
  @HttpCode(200)
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS")
  reject(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.payments.reject(u.sub, id, parseBody(rejectPaymentBody, body).reason);
  }

  /** Tasdiqlangan to'lovni bekor qilish: pul bilan bog'liq, faqat ustoz (BR-B05, BR-B08) */
  @Post("payments/:id/revoke")
  @HttpCode(200)
  @Roles("TEACHER")
  revoke(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.payments.revoke(u.sub, id, parseBody(rejectPaymentBody, body).reason);
  }

  /** Guruh a'zolarining obunasi (T-216): to'lov ma'lumoti, shuning uchun GROUPS emas PAYMENTS huquqi */
  @Get("groups/:id/payments")
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS")
  groupPaid(@Param("id") id: string) {
    return this.cash.groupPaid(id);
  }

  /** Ro'yxat naqd to'lov formasi uchun yordamchiga ham kerak (BR-B09); o'zgartirish faqat ustozda */
  @Get("plans")
  @Roles("TEACHER", "ASSISTANT")
  @Perm("PAYMENTS", "CASH")
  plansList() {
    return this.plans.adminList();
  }

  @Post("plans")
  @Roles("TEACHER")
  createPlan(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.plans.create(u.sub, parseBody(planInput, body));
  }

  @Patch("plans/:id")
  @Roles("TEACHER")
  updatePlan(@CurrentUser() u: JwtUser, @Param("id") id: string, @Body() body: unknown) {
    return this.plans.update(u.sub, id, parseBody(planInput.partial(), body));
  }

  @Get("billing-card")
  @Roles("TEACHER")
  async card() {
    const [card, options] = await Promise.all([this.plans.card(), this.plans.options()]);
    return { card, options };
  }

  @Put("billing-options")
  @Roles("TEACHER")
  saveOptions(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.plans.saveOptions(u.sub, parseBody(billingOptionsInput, body));
  }

  @Put("billing-card")
  @Roles("TEACHER")
  saveCard(@CurrentUser() u: JwtUser, @Body() body: unknown) {
    return this.plans.saveCard(u.sub, parseBody(cardInput, body));
  }
}
