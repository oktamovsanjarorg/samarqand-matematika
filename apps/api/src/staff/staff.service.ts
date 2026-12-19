import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { effectivePermissions, type StaffPermission, type StaffRow } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PERSON_SELECT, personName } from "../common/person";
import { staffAddedText, staffRemovedText } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { StaffMenuService } from "./staff-menu.service";

const SELECT = {
  id: true,
  username: true,
  phone: true,
  role: true,
  lastSeenAt: true,
  permissions: true,
  ...PERSON_SELECT,
} as const;

/**
 * Yordamchilar (T-086, BR-A05): ustoz o'quvchini yordamchi qiladi va qaytaradi.
 * Ustozlar (egalar) faqat .env dagi OWNER_* bilan belgilanadi, bu yerdan o'zgarmaydi.
 * Rol har so'rovda bazadan olinadi (BR-A03), shuning uchun o'zgarish darhol kuchga kiradi.
 */
@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notify: NotifyService,
    private readonly menu: StaffMenuService,
  ) {}

  async list(): Promise<StaffRow[]> {
    const rows = await this.prisma.user.findMany({
      where: { role: { in: ["TEACHER", "ASSISTANT"] }, isBlocked: false },
      orderBy: [{ role: "desc" }, { createdAt: "asc" }],
      select: SELECT,
    });
    return rows.map((u) => ({
      id: u.id,
      name: personName(u),
      username: u.username,
      phone: u.phone,
      role: u.role === "TEACHER" ? "TEACHER" : "ASSISTANT",
      lastSeenAt: u.lastSeenAt?.toISOString() ?? null,
      permissions: effectivePermissions(u.role, u.permissions),
    }));
  }

  async add(actorId: string, userId: string, permissions: StaffPermission[]): Promise<StaffRow[]> {
    await this.change(userId, "STUDENT", "ASSISTANT", permissions);
    await this.audit.log({
      actorId,
      action: "staff.add",
      entity: "User",
      entityId: userId,
      data: { permissions },
    });
    await this.notify.toUser(userId, staffAddedText);
    await this.menu.sync(userId);
    return this.list();
  }

  /** T-198: faqat yordamchida; ustozning huquqlari o'zgarmaydi (409) */
  async setPermissions(actorId: string, userId: string, permissions: StaffPermission[]): Promise<StaffRow[]> {
    const done = await this.prisma.user.updateMany({
      where: { id: userId, role: "ASSISTANT" },
      data: { permissions },
    });
    if (!done.count) throw new ConflictException("Huquqlarni faqat yordamchida oʻzgartirish mumkin");
    await this.audit.log({
      actorId,
      action: "staff.permissions",
      entity: "User",
      entityId: userId,
      data: { permissions },
    });
    return this.list();
  }

  async remove(actorId: string, userId: string): Promise<StaffRow[]> {
    await this.change(userId, "ASSISTANT", "STUDENT", []);
    await this.audit.log({ actorId, action: "staff.remove", entity: "User", entityId: userId });
    await this.notify.toUser(userId, staffRemovedText);
    await this.menu.sync(userId);
    return this.list();
  }

  /** Faqat kutilgan roldan o'tkazadi: ustoz yoki ota-onaga tegilmaydi */
  private async change(
    id: string,
    from: "STUDENT" | "ASSISTANT",
    to: "STUDENT" | "ASSISTANT",
    permissions: StaffPermission[],
  ) {
    const u = await this.prisma.user.findUnique({ where: { id }, select: { role: true } });
    if (!u) throw new NotFoundException("Foydalanuvchi topilmadi");
    const done = await this.prisma.user.updateMany({
      where: { id, role: from },
      data: { role: to, permissions },
    });
    if (!done.count)
      throw new ConflictException(
        from === "STUDENT"
          ? "Faqat oʻquvchini yordamchi qilish mumkin"
          : "Bu foydalanuvchi yordamchi emas (ustozni bu yerdan oʻzgartirib boʻlmaydi)",
      );
  }
}
