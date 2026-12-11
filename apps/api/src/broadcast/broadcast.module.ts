import { Module } from "@nestjs/common";
import { MediaModule } from "../storage/media.module";
import { BroadcastController } from "./broadcast.controller";
import { BroadcastScheduleService } from "./broadcast-schedule.service";
import { BroadcastHistoryService } from "./broadcast-history.service";
import { BroadcastPhotos } from "./broadcast-photos.service";
import { BroadcastService } from "./broadcast.service";

@Module({
  imports: [MediaModule],
  controllers: [BroadcastController],
  providers: [BroadcastService, BroadcastHistoryService, BroadcastPhotos, BroadcastScheduleService],
})
export class BroadcastModule {}
