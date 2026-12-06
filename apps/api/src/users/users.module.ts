import { Module } from "@nestjs/common";
import { UserSeenController } from "./user-seen.controller";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";

@Module({
  controllers: [UsersController, UserSeenController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
