import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@samarqand/db";
import type { ParentInvite, ParentPreview, TelegramProfile } from "@samarqand/shared";
import { randomBytes } from "node:crypto";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";

/**
 * T-231: ota-ona havolasi (t.me/<bot>?start=p_<kod>). O'quvchi /ota bilan oladi, ustoz esa kartadan
 * nusxalaydi (ilovada o'quvchi o'zi ham). Ota-ona ochganda bot avval "...ning ota-onasimisiz?" deb so'raydi, keyin raqamni.
 */
@Injectable()
export class ParentInviteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
  ) {}

  /** Kod birinchi so'ralganda yaratiladi va o'zgarmaydi */
  async ensureCode(profileId: string): Promise<string> {
    const profile = await this.prisma.studentProfile.findUniqueOrThrow({
      where: { id: profileId },
      select: { parentCode: true },
    });
    if (profile.parentCode) return profile.parentCode;
    for (let i = 0; i < 3; i++) {
      const code = randomBytes(4).toString("hex").toUpperCase();
      try {
        await this.prisma.studentProfile.update({ where: { id: profileId }, data: { parentCode: code } });
        return code;
      } catch (e) {
        // Juda kam uchraydigan to'qnashuv: boshqa kod bilan qayta urinamiz
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
      }
    }
    throw new Error("Ota-ona kodi yaratilmadi");
  }

  /** Ustoz kartasi va o'quvchining o'zi; qo'lda kiritilgan (Telegram'siz) o'quvchi uchun ham ishlaydi */
  async forStudent(userId: string): Promise<ParentInvite> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (user?.role !== "STUDENT") throw new NotFoundException("Oʻquvchi topilmadi");
    const profile = await this.prisma.studentProfile.upsert({
      where: { userId },
      update: {},
      create: { userId },
      select: { id: true },
    });
    const code = await this.ensureCode(profile.id);
    const bot = await this.notify.botLink();
    return { url: bot ? `${bot}?start=p_${code}` : null, code };
  }

  /** Bot: havola kimniki; o'quvchining o'zi ochsa "self" */
  async preview(code: string, from: TelegramProfile): Promise<ParentPreview> {
    const s = await this.prisma.studentProfile.findUnique({
      where: { parentCode: code },
      select: { fullName: true, user: { select: { telegramId: true, firstName: true, lastName: true } } },
    });
    if (!s) return { status: "invalid" };
    if (s.user.telegramId === BigInt(from.id)) return { status: "self" };
    const studentName = s.fullName ?? [s.user.firstName, s.user.lastName].filter(Boolean).join(" ");
    return { status: "ok", studentName };
  }
}
