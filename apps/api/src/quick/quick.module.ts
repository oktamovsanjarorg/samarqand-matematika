import { Module } from "@nestjs/common";
import { MediaModule } from "../storage/media.module";
import { AdminQuickController } from "./admin-quick.controller";
import { AdminQuickService } from "./admin-quick.service";
import { QuickAudience } from "./quick-audience";
import { QuickBankService } from "./quick-bank.service";
import { QuickController } from "./quick.controller";
import { QuickRegrade } from "./quick-regrade";
import { QuickResultsService } from "./quick-results.service";
import { QuickScheduler } from "./quick-scheduler";
import { QuickService } from "./quick.service";

/** Tez test (8-bosqich, docs/13-quick-test-plan.md) */
@Module({
  imports: [MediaModule],
  controllers: [AdminQuickController, QuickController],
  providers: [
    AdminQuickService,
    QuickService,
    QuickAudience,
    QuickBankService,
    QuickRegrade,
    QuickResultsService,
    QuickScheduler,
  ],
})
export class QuickModule {}
