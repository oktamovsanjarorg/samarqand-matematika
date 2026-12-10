import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module";
import { StudentInsightsService } from "../insights/student-insights.service";
import { MyOfflineService } from "../offline/my-offline.service";
import { MySchoolService } from "../students/my-school.service";
import { StatsService } from "../topic-tests/stats.service";
import { AdminParentsService } from "./admin-parents.service";
import { ChildProgressService } from "./child-progress.service";
import { ChildSummaryService } from "./child-summary.service";
import { ParentApproveService } from "./parent-approve.service";
import { ParentInviteService } from "./parent-invite.service";
import { ParentLinkService } from "./parent-link.service";
import { ParentWeekReport } from "./parent-week-report";
import { ParentsController } from "./parents.controller";

@Module({
  imports: [UsersModule],
  controllers: [ParentsController],
  providers: [
    ParentLinkService,
    ParentInviteService,
    ParentApproveService,
    AdminParentsService,
    ChildSummaryService,
    ChildProgressService,
    ParentWeekReport,
    // Holatsiz, faqat Prisma'ga bog'liq: ota-ona kabinetida qayta ishlatiladi
    StatsService,
    MySchoolService,
    MyOfflineService,
    StudentInsightsService,
  ],
})
export class ParentsModule {}
