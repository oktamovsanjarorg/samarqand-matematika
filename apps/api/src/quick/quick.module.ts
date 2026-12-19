import { Module } from "@nestjs/common";
import { MediaModule } from "../storage/media.module";
import { AdminQuickController } from "./admin-quick.controller";
import { AdminQuickService } from "./admin-quick.service";
import { QuickBotController } from "./quick-bot.controller";
import { QuickBotService } from "./quick-bot.service";
import { QuickAudience } from "./quick-audience";
import { QuickBankService } from "./quick-bank.service";
import { QuickController, QuickDraftPhotoController } from "./quick.controller";
import { QuickDraftReviewService } from "./quick-draft-review";
import { QuickDraftService } from "./quick-draft.service";
import { QuickRegrade } from "./quick-regrade";
import { QuickResultsService } from "./quick-results.service";
import { QuickScheduler } from "./quick-scheduler";
import { QuickService } from "./quick.service";
import { TelegramFiles } from "./telegram-files";

/** Tez test (8-bosqich, docs/13-quick-test-plan.md) */
@Module({
  imports: [MediaModule],
  controllers: [AdminQuickController, QuickController, QuickDraftPhotoController, QuickBotController],
  providers: [
    AdminQuickService,
    QuickService,
    QuickAudience,
    QuickBankService,
    QuickRegrade,
    QuickDraftService,
    QuickDraftReviewService,
    QuickResultsService,
    QuickScheduler,
    QuickBotService,
    TelegramFiles,
  ],
})
export class QuickModule {}
