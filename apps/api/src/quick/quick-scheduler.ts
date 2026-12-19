import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Ticker } from "../common/ticker";
import { ENV, type Env } from "../config/env";
import { QuickDraftReviewService } from "./quick-draft-review";
import { QuickService } from "./quick.service";

/** Tez test rejalashtiruvchisi: muddati o'tgan urinishlarni topshiradi (BR-QT02) */
@Injectable()
export class QuickScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly ticker = new Ticker(new Logger("Quick"));

  constructor(
    private readonly quick: QuickService,
    private readonly drafts: QuickDraftReviewService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit() {
    // Barcha rejalashtiruvchilar bitta oraliqda ishlaydi (testlarda 0: o'chiq)
    this.ticker.start(this.env.WEEKLY_TICK_SEC, () => this.tick(new Date()));
  }

  onModuleDestroy() {
    return this.ticker.stop();
  }

  async tick(now: Date) {
    await this.quick.closeExpired(now);
    await this.drafts.process(now);
  }
}
