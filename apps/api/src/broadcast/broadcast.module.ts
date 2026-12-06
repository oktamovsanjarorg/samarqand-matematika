import { Module } from "@nestjs/common";
import { BroadcastController } from "./broadcast.controller";
import { BroadcastScheduleService } from "./broadcast-schedule.service";
import { BroadcastService } from "./broadcast.service";

@Module({ controllers: [BroadcastController], providers: [BroadcastService, BroadcastScheduleService] })
export class BroadcastModule {}
