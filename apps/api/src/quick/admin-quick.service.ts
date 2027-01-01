import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import type {
  AdminQuickTestDetail,
  AdminQuickTestRow,
  QuickKey,
  QuickPublishResult,
  QuickTestInput,
} from "@samarqand/shared";
import { randomUUID } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { MediaStore, sniffImage } from "../storage/media-store";
import { QuickAudience } from "./quick-audience";
import { QuickRegrade } from "./quick-regrade";
import { asBank, asKey, asSections, iso, keyMissing, windowOf } from "./quick-views";
import { trashRecord } from "../trash/trash-people";
import { quickSnapshot } from "../trash/trash-tests";

export const MAX_PAGES = 40;

const toData = (i: QuickTestInput) => ({
  title: i.title,
  questionCount: i.questionCount,
  sections: i.sections as unknown as Prisma.InputJsonValue,
  groupIds: i.groupIds,
  opensAt: i.opensAt ? new Date(i.opensAt) : null,
  closesAt: i.closesAt ? new Date(i.closesAt) : null,
  durationMin: i.durationMin,
  showResult: i.showResult,
  showAnswers: i.showAnswers,
  draftRequired: i.draftRequired,
});

type Row = Prisma.QuickTestGetPayload<{ include: { _count: { select: { attempts: true } } } }>;

/** Tez test: ustoz va TESTS huquqli yordamchi (T-334) */
@Injectable()
export class AdminQuickService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaStore,
    private readonly audit: AuditService,
    private readonly audience: QuickAudience,
    private readonly regrade: QuickRegrade,
  ) {}

  private submittedCount = { _count: { select: { attempts: { where: { submittedAt: { not: null } } } } } };

  async list(): Promise<AdminQuickTestRow[]> {
    const rows = await this.prisma.quickTest.findMany({
      orderBy: { createdAt: "desc" },
      include: this.submittedCount,
    });
    const now = new Date();
    return rows.map((t) => ({
      id: t.id,
      title: t.title,
      questionCount: t.questionCount,
      pageCount: t.pages.length,
      fromBank: asBank(t.bank).length > 0,
      keyMissing: keyMissing(asKey(t.answerKey, t.questionCount)),
      window: windowOf(t, now),
      opensAt: iso(t.opensAt),
      closesAt: iso(t.closesAt),
      submitted: t._count.attempts,
      createdAt: t.createdAt.toISOString(),
    }));
  }

  private async row(id: string): Promise<Row> {
    const t = await this.prisma.quickTest.findUnique({ where: { id }, include: this.submittedCount });
    if (!t) throw new NotFoundException("Test topilmadi");
    return t;
  }

  async get(id: string): Promise<AdminQuickTestDetail> {
    const t = await this.row(id);
    const groups = await this.prisma.group.findMany({
      where: { id: { in: t.groupIds } },
      select: { name: true },
    });
    return {
      id: t.id,
      title: t.title,
      questionCount: t.questionCount,
      sections: asSections(t.sections),
      groupIds: t.groupIds,
      opensAt: iso(t.opensAt),
      closesAt: iso(t.closesAt),
      durationMin: t.durationMin,
      showResult: t.showResult,
      showAnswers: t.showAnswers,
      draftRequired: t.draftRequired,
      key: asKey(t.answerKey, t.questionCount),
      keyVersion: t.keyVersion,
      pageCount: t.pages.length,
      bank: asBank(t.bank),
      window: windowOf(t, new Date()),
      publishedAt: iso(t.publishedAt),
      announcedAt: iso(t.announcedAt),
      submitted: t._count.attempts,
      groupNames: groups.map((g) => g.name),
    };
  }

  async create(actorId: string, input: QuickTestInput): Promise<{ id: string }> {
    const t = await this.prisma.quickTest.create({
      data: { ...toData(input), answerKey: [], createdById: actorId },
    });
    await this.audit.log({ actorId, action: "quick.create", entity: "QuickTest", entityId: t.id, data: {} });
    return { id: t.id };
  }

  /**
   * BR-QT03: topshirilganlar qayta baholanadi (so'rov ichida: javobda yangi ballar), balli o'zgargan
   * o'quvchiga xabar fonda boradi (T-341, T-385). Kalit to'liq bo'lmasa kutiladi (T-415): javobi yozilmagan
   * savol hammaga ball berib, noto'g'ri xabar ketmasin
   */
  private async regradeAll(t: Row, key: QuickKey): Promise<void> {
    if (!t._count.attempts || keyMissing(key)) return;
    this.audience.queueRegraded(t.id, await this.regrade.test(t.id));
  }

  /** BR-QT03: savollar soni yoki bo'limlar o'zgarsa kalit moslanadi, versiya oshadi, eski kalit auditda qoladi */
  async update(actorId: string, id: string, input: QuickTestInput): Promise<AdminQuickTestDetail> {
    const t = await this.row(id);
    const key = asKey(t.answerKey, input.questionCount);
    const prevSections = asSections(t.sections);
    const rescored =
      t.questionCount !== input.questionCount ||
      JSON.stringify(prevSections) !== JSON.stringify(input.sections);
    // T-343: bankdan yig'ilgan testda savollar tartibi va turi nusxaga bog'langan
    if (rescored && asBank(t.bank).length)
      throw new BadRequestException("Bankdan yigʻilgan testda savollar soni va boʻlimlar oʻzgarmaydi");
    const saved = await this.prisma.quickTest.update({
      where: { id },
      data: {
        ...toData(input),
        answerKey: key as unknown as Prisma.InputJsonValue,
        ...(rescored ? { keyVersion: { increment: 1 } } : {}),
      },
    });
    if (t.durationMin !== saved.durationMin || iso(t.closesAt) !== iso(saved.closesAt))
      await this.regrade.deadlines(saved);
    const prev = { prev: asKey(t.answerKey, t.questionCount), prevSections, version: t.keyVersion + 1 };
    await this.audit.log({
      actorId,
      action: "quick.update",
      entity: "QuickTest",
      entityId: id,
      data: (rescored ? prev : {}) as unknown as Prisma.InputJsonValue,
    });
    if (rescored) await this.regradeAll(t, key);
    return this.get(id);
  }

  /** BR-QT03: kalit o'zgarsa versiya oshadi, eski kalit auditda qoladi, urinishlar qayta baholanadi */
  async setKey(actorId: string, id: string, key: QuickKey): Promise<AdminQuickTestDetail> {
    const t = await this.row(id);
    if (key.length !== t.questionCount)
      throw new BadRequestException(`Kalitda ${key.length} ta javob, savollar soni ${t.questionCount} ta`);
    const prev = asKey(t.answerKey, t.questionCount);
    if (JSON.stringify(prev) === JSON.stringify(key)) return this.get(id);
    await this.prisma.quickTest.update({
      where: { id },
      data: { answerKey: key as unknown as Prisma.InputJsonValue, keyVersion: { increment: 1 } },
    });
    await this.audit.log({
      actorId,
      action: "quick.key",
      entity: "QuickTest",
      entityId: id,
      data: { prev, version: t.keyVersion + 1 } as unknown as Prisma.InputJsonValue,
    });
    await this.regradeAll(t, key);
    return this.get(id);
  }

  async publish(actorId: string, id: string): Promise<QuickPublishResult> {
    const t = await this.row(id);
    const missing = keyMissing(asKey(t.answerKey, t.questionCount));
    if (missing) throw new ConflictException(`Kalitda ${missing} ta savol javobi yoʻq`);
    if (!t.pages.length && !asBank(t.bank).length)
      throw new ConflictException("Avval test faylini (sahifalarini) yuklang");
    const now = new Date();
    await this.prisma.quickTest.update({ where: { id }, data: { publishedAt: t.publishedAt ?? now } });
    const sent = t.announcedAt ? 0 : await this.audience.announce(id);
    await this.audit.log({
      actorId,
      action: "quick.publish",
      entity: "QuickTest",
      entityId: id,
      data: { sent },
    });
    return { publishedAt: (t.publishedAt ?? now).toISOString(), sent };
  }

  async unpublish(actorId: string, id: string): Promise<AdminQuickTestDetail> {
    await this.row(id);
    await this.prisma.quickTest.update({ where: { id }, data: { publishedAt: null } });
    await this.audit.log({ actorId, action: "quick.unpublish", entity: "QuickTest", entityId: id, data: {} });
    return this.get(id);
  }

  async remove(actorId: string, id: string): Promise<void> {
    const t = await this.row(id);
    // T-412: natijalar, qoralamalar va AI tahlili bilan axlat qutisiga; rasm fayllari diskda qoladi
    await this.prisma.$transaction(async (tx) => {
      const data = await quickSnapshot(tx, id);
      if (!data) throw new NotFoundException("Test topilmadi");
      await trashRecord(tx, { actorId, entity: "QuickTest", entityId: id, title: t.title, data });
      await tx.quickTest.delete({ where: { id } });
    });
    await this.audit.log({
      actorId,
      action: "quick.delete",
      entity: "QuickTest",
      entityId: id,
      data: { title: t.title, submitted: t._count.attempts },
    });
  }

  async addPage(id: string, body: unknown): Promise<{ pageCount: number }> {
    if (!Buffer.isBuffer(body) || body.length === 0) throw new BadRequestException("Rasm yuboring");
    const image = sniffImage(body);
    if (!image) throw new BadRequestException("Faqat rasm (JPG, PNG, WEBP) qabul qilinadi");
    const t = await this.row(id);
    if (t.pages.length >= MAX_PAGES) throw new BadRequestException(`Koʻpi bilan ${MAX_PAGES} ta sahifa`);
    const path = await this.media.save("tests", `${id}/${randomUUID()}`, body, image.ext);
    const u = await this.prisma.quickTest.update({ where: { id }, data: { pages: { push: path } } });
    return { pageCount: u.pages.length };
  }

  async removePage(actorId: string, id: string, n: number): Promise<{ pageCount: number }> {
    const t = await this.row(id);
    const path = t.pages[n - 1];
    if (!path) throw new NotFoundException("Sahifa topilmadi");
    const pages = t.pages.filter((_, i) => i !== n - 1);
    const title = `${t.title} · ${n}-sahifa`;
    const data = { testId: id, path, index: n - 1 };
    await this.prisma.$transaction([
      trashRecord(this.prisma, { actorId, entity: "QuickPage", entityId: `${id}:${path}`, title, data }),
      this.prisma.quickTest.update({ where: { id }, data: { pages } }),
    ]);
    return { pageCount: pages.length };
  }

  async page(id: string, n: number) {
    const t = await this.row(id);
    const path = t.pages[n - 1];
    if (!path) throw new NotFoundException("Sahifa topilmadi");
    return this.media.read(path);
  }
}
