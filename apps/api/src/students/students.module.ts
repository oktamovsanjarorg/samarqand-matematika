import { Module } from "@nestjs/common";
import { AdminStudentsController } from "./admin-students.controller";
import { AdminStudentsService } from "./admin-students.service";
import { ProfileController } from "./profile.controller";
import { ManualStudentsService } from "./manual-students.service";
import { MySchoolService } from "./my-school.service";
import { PendingStudentsService } from "./pending-students.service";
import { StudentPhonesService } from "./student-phones.service";
import { PhoneMatchService } from "./phone-match.service";
import { ProfileService } from "./profile.service";
import { StudentArchiveController } from "./student-archive.controller";
import { StudentArchiveService } from "./student-archive.service";
import { StudentCardService } from "./student-card.service";
import { StudentMergeService } from "./student-merge.service";
import { StudentPickService } from "./student-pick.service";
import { AttentionService } from "../insights/attention.service";
import { StudentInsightsService } from "../insights/student-insights.service";
import { MyOfflineService } from "../offline/my-offline.service";
import { StatsService } from "../topic-tests/stats.service";

@Module({
  controllers: [ProfileController, StudentArchiveController, AdminStudentsController],
  providers: [
    ProfileService,
    AdminStudentsService,
    ManualStudentsService,
    MySchoolService,
    StudentCardService,
    StudentPickService,
    StudentMergeService,
    PendingStudentsService,
    PhoneMatchService,
    StudentPhonesService,
    StudentArchiveService,
    // Holatsiz, faqat Prisma/Access'ga bog'liq: kartada qayta ishlatiladi
    AttentionService,
    StudentInsightsService,
    MyOfflineService,
    StatsService,
  ],
  // T-189: kirish javobida profil (AuthModule)
  exports: [ProfileService],
})
export class StudentsModule {}
