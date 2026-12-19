import { Controller, Get } from "@nestjs/common";
import { CurrentUser, OpenToGroupless, type JwtUser } from "../auth/decorators";
import { UsersService } from "./users.service";

@Controller("me")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @OpenToGroupless()
  me(@CurrentUser() user: JwtUser) {
    return this.users.me(user.sub);
  }
}
