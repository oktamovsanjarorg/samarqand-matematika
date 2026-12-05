import { Controller, Delete, Get, HttpCode, Param, Post } from "@nestjs/common";
import { TRASH_ANY_PERMS } from "@samarqand/shared";
import { CurrentUser, JwtUser, Perm, Roles } from "../auth/decorators";
import { TrashService } from "./trash.service";

/** O'chira oladigan tiklay ham oladi (T-260): yordamchi faqat o'z bo'limlaridagi yozuvlarni ko'radi */
@Roles("TEACHER", "ASSISTANT")
@Perm(...TRASH_ANY_PERMS)
@Controller("admin/trash")
export class TrashController {
  constructor(private readonly trash: TrashService) {}

  @Get()
  list(@CurrentUser() u: JwtUser) {
    return this.trash.list(new Date(), { role: u.role, permissions: u.permissions ?? [] });
  }

  @Post(":id/restore")
  @HttpCode(200)
  restore(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.trash.restore(u.sub, { role: u.role, permissions: u.permissions ?? [] }, id);
  }

  /** Muddatidan oldin butunlay o'chirish faqat ustozda */
  @Delete(":id")
  @Roles("TEACHER")
  @HttpCode(204)
  purge(@CurrentUser() u: JwtUser, @Param("id") id: string) {
    return this.trash.purge(u.sub, { role: u.role, permissions: u.permissions ?? [] }, id);
  }
}
