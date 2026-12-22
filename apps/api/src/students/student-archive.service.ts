import { Injectable } from "@nestjs/common";
import {
  ARCHIVE_UNDO_HOURS,
  type ArchiveResult,
  type RestoreResult,
  type StudentArchiveInput,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";

const CLEAR = { archivedAt: null, archiveReason: null, archivedGroupId: null, archivedJoinedAt: null };

/**
 * Arxiv (T-406, BR-S14): o'qishni tugatgan yoki kelmay qo'ygan o'quvchi. Yangi holat emas: guruhdan chiqadi, shuning
 * uchun hamma sanoq, qarz va eslatmadan o'zi tushadi (BR-S13). To'lov, obuna va davomatga tegilmaydi, xabar yuborilmaydi.
 */
@Injectable()
export class StudentArchiveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async archive(actorId: string, { userIds, reason }: StudentArchiveInput): Promise<ArchiveResult> {
    const rows = await this.prisma.studentProfile.findMany({
      where: {
        userId: { in: userIds },
        acceptedAt: { not: null },
        archivedAt: null,
        user: { role: "STUDENT" },
      },
      select: { userId: true, groupId: true, groupJoinedAt: true },
    });
    const archivedAt = new Date();
    // Shart qayta tekshiriladi: shu orada boshqa guruhga o'tgan yoki arxivlangan o'quvchi o'zgarmaydi
    const changed = await this.prisma.$transaction(
      rows.map((r) =>
        this.prisma.studentProfile.updateMany({
          where: { userId: r.userId, archivedAt: null, groupId: r.groupId },
          data: {
            groupId: null,
            archivedAt,
            archiveReason: reason,
            archivedGroupId: r.groupId,
            archivedJoinedAt: r.groupJoinedAt,
          },
        }),
      ),
    );
    const done = rows.filter((_, i) => changed[i]?.count);
    for (const r of done)
      await this.audit.log({
        actorId,
        action: "student.archive",
        entity: "User",
        entityId: r.userId,
        data: { reason, groupId: r.groupId },
      });
    return { userIds: done.map((r) => r.userId) };
  }

  /** Eski guruhiga qaytadi va hisob avvalgi obunasidan davom etadi; guruh o'chirilgan bo'lsa guruhsiz qoladi */
  async restore(actorId: string, userIds: string[], now = new Date()): Promise<RestoreResult> {
    const rows = await this.prisma.studentProfile.findMany({
      where: { userId: { in: userIds }, archivedAt: { not: null } },
      select: {
        userId: true,
        archivedAt: true,
        archivedJoinedAt: true,
        archivedGroupId: true,
        archivedGroup: { select: { isActive: true } },
      },
    });
    const undoSince = new Date(now.getTime() - ARCHIVE_UNDO_HOURS * 3_600_000);
    const done: typeof rows = [];
    await this.prisma.$transaction(async (tx) => {
      for (const r of rows) {
        const groupId = r.archivedGroupId;
        const { count } = await tx.studentProfile.updateMany({
          where: { userId: r.userId, archivedAt: r.archivedAt },
          data: { ...CLEAR, groupId },
        });
        if (!count) continue;
        done.push(r);
        // Trigger qo'shilgan vaqtni "hozir" qiladi; xato bosilib darhol qaytarilsa avvalgisi tiklanadi (BR-G02, BR-B13)
        if (groupId && r.archivedAt && r.archivedAt > undoSince)
          await tx.studentProfile.update({
            where: { userId: r.userId },
            data: { groupJoinedAt: r.archivedJoinedAt },
          });
      }
    });
    for (const r of done)
      await this.audit.log({
        actorId,
        action: "student.restore",
        entity: "User",
        entityId: r.userId,
        data: { groupId: r.archivedGroupId },
      });
    return {
      userIds: done.map((r) => r.userId),
      ungrouped: done.filter((r) => !r.archivedGroup?.isActive).length,
    };
  }
}
