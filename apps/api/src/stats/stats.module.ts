import { Module } from "@nestjs/common";
import { PaymentStatsService } from "./payment-stats.service";
import { StatsController } from "./stats.controller";
import { StatsService } from "./stats.service";

@Module({ controllers: [StatsController], providers: [StatsService, PaymentStatsService] })
export class StatsModule {}
