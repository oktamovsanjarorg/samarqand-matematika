import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import {
  SCHEDULE_MAX_DAYS,
  targetGroups,
  type BroadcastSchedule,
  type ScheduledBroadcastRow,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { Ticker } from "../common/ticker";
import { ENV, type Env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { asAudience, groupLabel, rowGroups } from "./broadcast-history.service";
import { BroadcastPhotos } from "./broadcast-photos.service";
import { BroadcastService } from "./broadcast.service";
import { trashRecord } from "../trash/trash-people";

const DAY = 86_400_000;

/**
 * T-289: rejalashtirilgan e'lonlar. Vaqti kelganini ticker yuboradi: yozuv avval o'chiriladi (ikki marta
 * ketmasin), keyin oddiy e'lon kabi yuboriladi va natija jurnalga tushadi (tarixda ko'rinadi)
 */
@Injectable()
export class BroadcastScheduleService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("RejaEʼlon");
  private readonly ticker = new Ticker(this.log);

  constructor(
    private readonly prisma: PrismaService,
    private readonly broadcast: BroadcastService,
    private readonly audit: AuditService,
    private readonly photos: BroadcastPhotos,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit() {
    this.ticker.start(this.env.WEEKLY_TICK_SEC, () => this.tick(new Date()));
  }

  onModuleDestroy() {
    return this.ticker.stop();
  }

  async create(actorId: string, input: BroadcastSchedule, now = new Date()): Promise<ScheduledBroadcastRow> {
    const sendAt = new Date(input.sendAt);
    if (sendAt.getTime() <= now.getTime()) throw new BadRequestException("Vaqt oʻtib ketgan");
    if (sendAt.getTime() > now.getTime() + SCHEDULE_MAX_DAYS * DAY)
      throw new BadRequestException(`Koʻpi bilan ${SCHEDULE_MAX_DAYS} kun keyinga rejalashtiriladi`);
    const groupIds = targetGroups(input);
    if (
      groupIds.length &&
      (await this.prisma.group.count({ where: { id: { in: groupIds } } })) < groupIds.length
    )
      throw new NotFoundException("Guruh topilmadi");
    if (input.photo) await this.photos.read(input.photo);
    const row = await this.prisma.broadcastPlan.create({
      data: {
        text: input.text,
        audience: input.audience,
        groupId: groupIds[0] ?? null,
        groupIds,
        appButton: input.appButton ?? true,
        photo: input.photo ?? null,
        sendAt,
        createdById: actorId,
      },
    });
    await this.audit.log({
      actorId,
      action: "broadcast.schedule",
      entity: "BroadcastPlan",
      entityId: row.id,
      data: { sendAt: row.sendAt.toISOString() },
    });
    return (await this.list()).find((r) => r.id === row.id) as ScheduledBroadcastRow;
  }

  async list(): Promise<ScheduledBroadcastRow[]> {
    const rows = await this.prisma.broadcastPlan.findMany({ orderBy: { sendAt: "asc" } });
    const ids = [...new Set(rows.flatMap(rowGroups))];
    const groups = await this.prisma.group.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    const name = new Map(groups.map((g) => [g.id, g.name]));
    return rows.map((r) => ({
      id: r.id,
      text: r.text,
      audience: asAudience(r.audience),
      groupName: groupLabel(rowGroups(r), name),
      appButton: r.appButton,
      photo: r.photo,
      sendAt: r.sendAt.toISOString(),
    }));
  }

  async cancel(actorId: string, id: string): Promise<void> {
    const gone = () => new NotFoundException("Eʼlon topilmadi yoki yuborilgan");
    await this.prisma.$transaction(async (tx) => {
      const plan = await tx.broadcastPlan.findUnique({ where: { id } });
      if (!plan) throw gone();
      const data = { plan };
      await trashRecord(tx, { actorId, entity: "BroadcastPlan", entityId: id, title: plan.text, data });
      const { count } = await tx.broadcastPlan.deleteMany({ where: { id } });
      if (!count) throw gone();
    });
    await this.audit.log({ actorId, action: "broadcast.cancel", entity: "BroadcastPlan", entityId: id });
  }

  /** Yuborilgan e'lonlar soni. Yuborilmay qolgani (guruhi o'chgan, xato) axlat qutisiga tushadi (T-424) */
  async tick(now: Date): Promise<number> {
    const due = await this.prisma.broadcastPlan.findMany({ where: { sendAt: { lte: now } } });
    let sent = 0;
    for (const d of due) {
      const { count } = await this.prisma.broadcastPlan.deleteMany({ where: { id: d.id } });
      if (!count) continue;
      const input = {
        text: d.text,
        audience: asAudience(d.audience),
        groupId: d.groupId,
        groupIds: rowGroups(d),
        dryRun: false,
        appButton: d.appButton,
        photo: d.photo,
      };
      await this.broadcast.send(d.createdById, input).then(
        () => (sent += 1),
        async (e: unknown) => {
          this.log.warn(`Rejalashtirilgan eʼlon yuborilmadi: ${String(e)}`);
          const entry = {
            entity: "BroadcastPlan" as const,
            entityId: d.id,
            title: d.text,
            data: { plan: d },
          };
          await trashRecord(this.prisma, { actorId: null, ...entry });
        },
      );
    }
    return sent;
  }
}
