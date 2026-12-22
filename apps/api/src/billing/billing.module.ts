import { Module } from "@nestjs/common";
import { AdminBillingController } from "./admin-billing.controller";
import { AdminPaymentsService } from "./admin-payments.service";
import { BillingController } from "./billing.controller";
import { CashPaymentsService } from "./cash-payments.service";
import { StudentPricingService } from "./student-pricing.service";
import { DebtReviewController } from "./debt-review.controller";
import { DebtReviewService } from "./debt-review.service";
import { DebtorsService } from "./debtors.service";
import { ForecastService } from "./forecast.service";
import { IncomeService } from "./income.service";
import { ParentBillingController } from "./parent-billing.controller";
import { PaidUntilService } from "./paid-until.service";
import { PaymentStudentsService } from "./payment-students.service";
import { PaymentsService } from "./payments.service";
import { PlansService } from "./plans.service";
import { MediaModule } from "../storage/media.module";
import { SubscriptionReminders } from "./subscription-reminders";

@Module({
  imports: [MediaModule],
  controllers: [BillingController, ParentBillingController, DebtReviewController, AdminBillingController],
  providers: [
    PlansService,
    PaymentsService,
    AdminPaymentsService,
    CashPaymentsService,
    StudentPricingService,
    PaidUntilService,
    IncomeService,
    ForecastService,
    DebtorsService,
    DebtReviewService,
    PaymentStudentsService,
    SubscriptionReminders,
  ],
})
export class BillingModule {}
