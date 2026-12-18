import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module";
import { AdminLoginController } from "./admin-login.controller";
import { AdminLoginService } from "./admin-login.service";
import { SalariesController } from "./salaries.controller";
import { SalariesService } from "./salaries.service";
import { StaffCardService } from "./staff-card.service";
import { StaffController } from "./staff.controller";
import { StaffInviteController } from "./staff-invite.controller";
import { StaffInviteService } from "./staff-invite.service";
import { StaffMenuService } from "./staff-menu.service";
import { StaffService } from "./staff.service";

@Module({
  imports: [UsersModule],
  controllers: [AdminLoginController, StaffController, StaffInviteController, SalariesController],
  providers: [
    AdminLoginService,
    StaffService,
    StaffCardService,
    StaffInviteService,
    StaffMenuService,
    SalariesService,
  ],
})
export class StaffModule {}
