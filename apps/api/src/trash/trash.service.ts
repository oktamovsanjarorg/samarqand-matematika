import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@samarqand/db";
import {
  TRASH_DAYS,
  TRASH_ENTITIES,
  TRASH_LABELS,
  TRASH_PERMS,
  TRASH_TEACHER_ONLY,
  type RoleName,
  type StaffPermission,
  type TrashEntity,
  type TrashRow,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PERSON_SELECT, personName } from "../common/person";
import { PrismaService } from "../prisma/prisma.service";
import { restoreGroup, type GroupTrash } from "./trash-group";
import { restoreStudent, type StudentTrash } from "./trash-student";
import { restoreOfflineTest, restoreParentLink, trashRecord, type OfflineTrash } from "./trash-people";

const DAY = 86_400_000;
const LIST_LIMIT = 200;
const str = (v: unknown) => (typeof v === "string" ? v : null);

/** O'chirilayotgan qator: kurs, mavzu, dars yoki savol */
export type ContentRow = { id: string } & Record<string, unknown>;
type ContentEntity = "Course" | "Topic" | "Lesson" | "Question";

/** Kim ko'ryapti: rol va huquqlar (ustozda hammasi) */
export interface TrashViewer {
  role: RoleName;
  permissions: readonly StaffPermission[];
}

/** Yordamchi huquqiga qarab ko'radigan yozuvlari (T-260); guruh faqat ustozda (T-261) */
const visible = (v: TrashViewer): TrashEntity[] =>
  TRASH_ENTITIES.filter(
    (e) =>
      v.permissions.includes(TRASH_PERMS[e]) && (v.role === "TEACHER" || !TRASH_TEACHER_ONLY.includes(e)),
  );

/**
 * Axlat qutisi (T-099, T-260, FR-U05, BR-C06). O'chirishda qatorning to'liq nusxasi yoziladi, TRASH_DAYS kun
 * ichida tiklanadi. Kontentdan faqat bo'sh yoki ishlatilmagan qator o'chiriladi (BR-C03, BR-P05), shuning uchun
 * bitta qatorni tiklash yetarli; offline test natijalari bilan, ota-ona ulanishi bitta qator bo'lib tushadi.
 */
@Injectable()
export class TrashService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** O'chirish bilan bitta tranzaksiyada bajariladigan yozuv */
  record(actorId: string, entity: ContentEntity, row: ContentRow) {
    return trashRecord(this.prisma, {
      actorId,
      entity,
      entityId: row.id,
      title: str(row.title) ?? str(row.text) ?? "",
      parentId: str(row.courseId) ?? str(row.topicId),
      data: row,
    });
  }

  /** 30 kundan eskilari butunlay o'chadi, izi jurnalda qoladi (T-260) */
  private async expire(now: Date) {
    const where = { deletedAt: { lt: new Date(now.getTime() - TRASH_DAYS * DAY) } };
    const old = await this.prisma.trashItem.findMany({ where, select: { entity: true, title: true } });
    if (!old.length) return;
    await this.prisma.trashItem.deleteMany({ where });
    await this.audit.log({
      actorId: null,
      action: "trash.expire",
      entity: "TrashItem",
      data: { count: old.length, items: old.slice(0, 50) },
    });
  }

  async list(now: Date, viewer: TrashViewer): Promise<TrashRow[]> {
    await this.expire(now);
    const rows = await this.prisma.trashItem.findMany({
      where: { entity: { in: visible(viewer) } },
      orderBy: { deletedAt: "desc" },
      take: LIST_LIMIT,
      select: {
        id: true,
        entity: true,
        title: true,
        parentId: true,
        deletedAt: true,
        deletedBy: { select: PERSON_SELECT },
      },
    });
    const places = await this.places(rows.flatMap((r) => (r.parentId ? [r.parentId] : [])));
    return rows.map((r) => ({
      id: r.id,
      entity: r.entity as TrashEntity,
      title: r.title,
      place: r.parentId ? (places.get(r.parentId) ?? null) : null,
      deletedAt: r.deletedAt.toISOString(),
      deletedBy: r.deletedBy ? personName(r.deletedBy) : null,
      expiresAt: new Date(r.deletedAt.getTime() + TRASH_DAYS * DAY).toISOString(),
    }));
  }

  private async item(id: string, viewer: TrashViewer) {
    const item = await this.prisma.trashItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException("Axlat qutisida topilmadi");
    const entity = item.entity as TrashEntity;
    if (!visible(viewer).includes(entity)) throw new ForbiddenException("Bu yozuvni tiklash huquqi yoʻq");
    return { ...item, entity };
  }

  async restore(actorId: string, viewer: TrashViewer, id: string) {
    const item = await this.item(id, viewer);
    const { entity } = item;
    if (entity === "OfflineTest" || entity === "ParentLink" || entity === "Group" || entity === "Student") {
      await this.prisma.$transaction(async (tx) => {
        const data = item.data as unknown;
        if (entity === "OfflineTest") await restoreOfflineTest(tx, data as OfflineTrash);
        else if (entity === "Group") await restoreGroup(tx, data as GroupTrash);
        else if (entity === "Student") await restoreStudent(tx, data as StudentTrash);
        else await restoreParentLink(tx, data as Prisma.JsonObject);
        await tx.trashItem.delete({ where: { id } });
      });
    } else {
      await this.mustParent(entity, item.parentId);
      const data = {
        ...(item.data as Prisma.JsonObject),
        order: await this.nextOrder(entity, item.parentId),
      };
      await this.prisma.$transaction([
        this.create(entity, data),
        this.prisma.trashItem.delete({ where: { id } }),
      ]);
    }
    await this.audit.log({ actorId, action: "trash.restore", entity, entityId: item.entityId });
    return { entity, entityId: item.entityId };
  }

  /** Muddatidan oldin butunlay o'chirish (T-260, faqat ustoz): izi jurnalda nomi bilan qoladi */
  async purge(actorId: string, viewer: TrashViewer, id: string): Promise<void> {
    const item = await this.item(id, viewer);
    await this.prisma.trashItem.delete({ where: { id } });
    await this.audit.log({
      actorId,
      action: "trash.purge",
      entity: item.entity,
      entityId: item.entityId,
      data: { title: item.title },
    });
  }

  /** Ota yozuv joyida bo'lishi kerak: aks holda avval otani tiklash so'raladi */
  private async mustParent(entity: ContentEntity, parentId: string | null) {
    if (!parentId) return;
    const where = { where: { id: parentId } };
    const exists =
      entity === "Topic" ? await this.prisma.course.count(where) : await this.prisma.topic.count(where);
    if (exists) return;
    const parent = await this.prisma.trashItem.findFirst({
      where: { entityId: parentId },
      select: { entity: true, title: true },
    });
    throw new ConflictException(
      parent
        ? `Avval ${TRASH_LABELS[parent.entity as TrashEntity].toLowerCase()}ni tiklang: «${parent.title}»`
        : "Joylashgan boʻlimi butunlay oʻchgan: tiklab boʻlmaydi",
    );
  }

  /** Tiklangan qator ro'yxat oxiriga qo'yiladi: tartib raqamlari to'qnashmaydi */
  private nextOrder(entity: ContentEntity, parentId: string | null): Promise<number> {
    const p = parentId ?? "";
    if (entity === "Course") return this.prisma.course.count();
    if (entity === "Topic") return this.prisma.topic.count({ where: { courseId: p } });
    if (entity === "Lesson") return this.prisma.lesson.count({ where: { topicId: p } });
    return this.prisma.question.count({ where: { topicId: p } });
  }

  private create(entity: ContentEntity, data: Prisma.JsonObject) {
    const d = data as unknown;
    if (entity === "Course")
      return this.prisma.course.create({ data: d as Prisma.CourseUncheckedCreateInput });
    if (entity === "Topic") return this.prisma.topic.create({ data: d as Prisma.TopicUncheckedCreateInput });
    if (entity === "Lesson")
      return this.prisma.lesson.create({ data: d as Prisma.LessonUncheckedCreateInput });
    // Yozma savolda javob yo'q (null): Json ustuniga null DbNull bilan yoziladi
    const q = d as Prisma.QuestionUncheckedCreateInput;
    return this.prisma.question.create({ data: { ...q, answer: q.answer ?? Prisma.DbNull } });
  }

  /** Ota id → "Kurs", "Kurs · Mavzu" yoki guruh nomi (offline test) */
  private async places(ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)];
    const [courses, topics, groups] = await Promise.all([
      this.prisma.course.findMany({ where: { id: { in: unique } }, select: { id: true, title: true } }),
      this.prisma.topic.findMany({
        where: { id: { in: unique } },
        select: { id: true, title: true, course: { select: { title: true } } },
      }),
      this.prisma.group.findMany({ where: { id: { in: unique } }, select: { id: true, name: true } }),
    ]);
    return new Map([
      ...groups.map((g) => [g.id, g.name] as const),
      ...courses.map((c) => [c.id, c.title] as const),
      ...topics.map((t) => [t.id, `${t.course.title} · ${t.title}`] as const),
    ]);
  }
}
