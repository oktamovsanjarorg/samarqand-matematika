import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module";
import { AdminMessagesService } from "./admin-messages.service";
import { AdminMessagesController, MessagesController } from "./messages.controller";
import { MessagesService } from "./messages.service";

@Module({
  imports: [UsersModule],
  controllers: [MessagesController, AdminMessagesController],
  providers: [MessagesService, AdminMessagesService],
})
export class MessagesModule {}
