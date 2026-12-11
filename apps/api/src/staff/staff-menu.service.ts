import { Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import { STAFF_ROLES } from "@samarqand/shared";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";

/**
 * T-370: xodim Telegram'da panelni bitta sahifa bilan ochadi. Umumiy "Ilova" tugmasi Mini App'ni ochardi, u esa
 * panelga o'tkazardi: ikki sahifa ketma-ket yuklanardi. Endi xodimning o'z chatidagi tugma panelning manzili.
 * Tugma faqat qulaylik: huquqni har doim server tekshiradi.
 */
@Injectable()
export class StaffMenuService implements OnApplicationBootstrap {
  private readonly log = new Logger("StaffMenu");
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
  ) {}

  /** Deploy'dan keyin hamma xodimda to'g'ri tugma; ishga tushishni kutdirmaydi */
  onApplicationBootstrap() {
    void this.syncAll().catch((e: unknown) => this.log.warn(e instanceof Error ? e.name : "xato"));
  }

  async syncAll(): Promise<void> {
    const staff = await this.prisma.user.findMany({
      where: { role: { in: [...STAFF_ROLES] }, isBlocked: false, telegramId: { not: null } },
      select: { telegramId: true },
    });
    for (const s of staff) if (s.telegramId) await this.notify.setMenu(s.telegramId, true);
  }

  /** Rol o'zgarganda va panelga kirganda: tugma bazadagi rolga mos qo'yiladi */
  async sync(userId: string): Promise<void> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { telegramId: true, role: true, isBlocked: true },
    });
    if (u?.telegramId) await this.notify.setMenu(u.telegramId, !u.isBlocked && STAFF_ROLES.includes(u.role));
  }
}
