import { Module } from "@nestjs/common";
import { AccessModule } from "../access/access.module";
import { AttendanceReminder } from "./attendance-reminder";
import { AttendanceMonthService } from "./attendance-month.service";
import { AttendanceService } from "./attendance.service";
import { GroupsController } from "./groups.controller";
import { GroupsService } from "./groups.service";

@Module({
  imports: [AccessModule],
  controllers: [GroupsController],
  providers: [GroupsService, AttendanceService, AttendanceMonthService, AttendanceReminder],
})
export class GroupsModule {}
