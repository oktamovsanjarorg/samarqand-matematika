import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  BROADCAST_AUDIENCES,
  RECALL_HOURS,
  type BroadcastAudience,
  type BroadcastDeliveryRow,
  type BroadcastLogRow,
  type BroadcastRecallResult,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PERSON_SELECT, personName } from "../common/person";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";

const HISTORY = 20;
export const asAudience = (a: string): BroadcastAudience => BROADCAST_AUDIENCES.find((x) => x === a) ?? "all";

/** Yozuvdagi guruhlar: yangi `groupIds`, eski yozuvda faqat `groupId` */
export const rowGroups = (r: { groupId: string | null; groupIds: string[] }): string[] =>
  r.groupIds.length ? r.groupIds : r.groupId ? [r.groupId] : [];

/** "Atom, Delta"; guruh yo'q = null (hamma guruh) */
export function groupLabel(ids: string[], name: Map<string, string>): string | null {
  if (!ids.length) return null;
  return ids.map((id) => name.get(id) ?? "oʻchirilgan guruh").join(", ");
}

/** Yuborilgan e'lonlar (T-117, T-362): tarix, kimga yetgani va qaytarib olish */
@Injectable()
export class BroadcastHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly audit: AuditService,
  ) {}

  /** Oxirgi e'lonlar, yangisi birinchi */
  async list(now = new Date()): Promise<BroadcastLogRow[]> {
    const since = now.getTime() - RECALL_HOURS * 3_600_000;
    const rows = await this.prisma.broadcast.findMany({
      orderBy: { createdAt: "desc" },
      take: HISTORY,
      include: { _count: { select: { deliveries: { where: { messageId: { not: null } } } } } },
    });
    const ids = [...new Set(rows.flatMap(rowGroups))];
    const groups = await this.prisma.group.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    const name = new Map(groups.map((g) => [g.id, g.name]));
    return rows.map((r) => ({
      id: r.id,
      at: r.createdAt.toISOString(),
      audience: asAudience(r.audience),
      groupName: groupLabel(rowGroups(r), name),
      recipients: r.recipients,
      sent: r.sent,
      text: r.text,
      photo: r.photo,
      recalledAt: r.recalledAt?.toISOString() ?? null,
      canRecall: !r.recalledAt && r._count.deliveries > 0 && r.createdAt.getTime() > since,
    }));
  }

  /** Yetmaganlar birinchi, keyin ism bo'yicha */
  async deliveries(id: string): Promise<BroadcastDeliveryRow[]> {
    const rows = await this.prisma.broadcastDelivery.findMany({
      where: { broadcastId: id },
      select: { messageId: true, user: { select: { id: true, role: true, ...PERSON_SELECT } } },
    });
    return rows
      .map((d) => ({
        userId: d.user.id,
        name: personName(d.user),
        role: d.user.role === "PARENT" ? ("PARENT" as const) : ("STUDENT" as const),
        ok: d.messageId !== null,
      }))
      .sort((a, b) => Number(a.ok) - Number(b.ok) || a.name.localeCompare(b.name));
  }

  /** Yuborilgan xabarlarni hammaning chatidan o'chiradi: bir marta, RECALL_HOURS ichida */
  async recall(actorId: string, id: string, now = new Date()): Promise<BroadcastRecallResult> {
    if (!(await this.prisma.broadcast.count({ where: { id } })))
      throw new NotFoundException("Eʼlon topilmadi");
    const since = new Date(now.getTime() - RECALL_HOURS * 3_600_000);
    const { count } = await this.prisma.broadcast.updateMany({
      where: { id, recalledAt: null, createdAt: { gt: since } },
      data: { recalledAt: now },
    });
    if (!count) throw new BadRequestException(`Eʼlon qaytarib olingan yoki ${RECALL_HOURS} soatdan oshgan`);
    const list = await this.prisma.broadcastDelivery.findMany({
      where: { broadcastId: id, messageId: { not: null }, chatId: { not: null } },
    });
    const done = await Promise.all(
      list.map((d) => this.notify.unpost(d.chatId as bigint, d.messageId as number)),
    );
    const removed = done.filter(Boolean).length;
    const result = { removed, failed: list.length - removed };
    await this.audit.log({
      actorId,
      action: "broadcast.recall",
      entity: "Broadcast",
      entityId: id,
      data: result,
    });
    return result;
  }
}
