import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@samarqand/db";
import {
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
import { isContent, RESTORERS, type ContentEntity } from "./trash-restorers";
import { trashRecord } from "./trash-people";
import type { Tx } from "./trash-guard";

const str = (v: unknown) => (typeof v === "string" ? v : null);

/** O'chirilayotgan qator: kurs, mavzu, dars yoki savol */
export type ContentRow = { id: string } & Record<string, unknown>;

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
 * Axlat qutisi (T-099, T-260, FR-U05, BR-C06). O'chirishda to'liq nusxa yoziladi va muddatsiz
 * turadi: istalgan payt tiklanadi, butunlay o'chirish yo'q (T-411, T-412). Kontentdan faqat bo'sh yoki
 * ishlatilmagan qator o'chiriladi (BR-C03, BR-P05); qolganlari bog'liq qatorlari bilan tushadi.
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

  async list(viewer: TrashViewer): Promise<TrashRow[]> {
    const rows = await this.prisma.trashItem.findMany({
      where: { entity: { in: visible(viewer) } },
      orderBy: { deletedAt: "desc" },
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
    }));
  }

  private async item(id: string, viewer: TrashViewer) {
    const item = await this.prisma.trashItem.findUnique({ where: { id } });
    if (!item || item.entity.startsWith("Restored:")) throw new NotFoundException("Axlat qutisida topilmadi");
    const entity = item.entity as TrashEntity;
    if (!visible(viewer).includes(entity)) throw new ForbiddenException("Bu yozuvni tiklash huquqi yoʻq");
    return { ...item, entity };
  }

  /**
   * T-412: tiklangan nusxa ham o'chirilmaydi, ro'yxatdan yashiriladi ("Restored:..."): biror qator
   * tiklanmay qolsa ham ma'lumot arxivda turadi. Ikki marta bosilsa ikkinchisi 409.
   */
  async restore(actorId: string, viewer: TrashViewer, id: string) {
    const item = await this.item(id, viewer);
    const { entity } = item;
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.trashItem.updateMany({
        where: { id, entity },
        data: { entity: `Restored:${entity}` },
      });
      if (!count) throw new ConflictException("Bu yozuv allaqachon tiklangan");
      if (isContent(entity)) await this.restoreContent(tx, { ...item, entity });
      else await RESTORERS[entity](tx, item.data as never);
    });
    await this.audit.log({ actorId, action: "trash.restore", entity, entityId: item.entityId });
    return { entity, entityId: item.entityId };
  }

  private async restoreContent(
    tx: Tx,
    item: { entity: ContentEntity; parentId: string | null; data: Prisma.JsonValue },
  ) {
    const { entity, parentId } = item;
    await this.mustParent(entity, parentId);
    const { tutorChatIds, ...row } = item.data as Prisma.JsonObject;
    const data = { ...row, order: await this.nextOrder(entity, parentId) };
    const created = await this.create(tx, entity, data);
    // T-412: savol o'chganda uzilgan AI suhbatlari qayta bog'lanadi
    if (Array.isArray(tutorChatIds))
      await tx.tutorChat.updateMany({
        where: { id: { in: tutorChatIds as string[] }, questionId: null },
        data: { questionId: created.id },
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
      where: { entityId: parentId, entity: { in: [...TRASH_ENTITIES] } },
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

  private create(tx: Tx, entity: ContentEntity, data: Prisma.JsonObject): Promise<{ id: string }> {
    const d = data as unknown;
    if (entity === "Course") return tx.course.create({ data: d as Prisma.CourseUncheckedCreateInput });
    if (entity === "Topic") return tx.topic.create({ data: d as Prisma.TopicUncheckedCreateInput });
    if (entity === "Lesson") return tx.lesson.create({ data: d as Prisma.LessonUncheckedCreateInput });
    // Yozma savolda javob yo'q (null): Json ustuniga null DbNull bilan yoziladi
    const q = d as Prisma.QuestionUncheckedCreateInput;
    return tx.question.create({ data: { ...q, answer: q.answer ?? Prisma.DbNull } });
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
