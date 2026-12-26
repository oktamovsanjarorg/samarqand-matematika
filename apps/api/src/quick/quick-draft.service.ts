import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { MAX_DRAFT_PHOTOS, draftVerdict, type AdminDraftView, type RoleName } from "@samarqand/shared";
import { randomUUID } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { MediaStore, sniffImage } from "../storage/media-store";
import { trashRecord } from "../trash/trash-people";
import { PERSON_SELECT, personName } from "../common/person";

/**
 * Qoralama (chernovik) rasmlari (T-404). O'quvchi testni ishlash davomida yuklaydi, topshirgach o'zgarmaydi.
 * Rasmni faqat o'sha o'quvchi, uning tasdiqlangan ota-onasi va xodim ko'radi.
 */
@Injectable()
export class QuickDraftService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaStore,
    private readonly audit: AuditService,
  ) {}

  async ids(attemptId: string): Promise<string[]> {
    const rows = await this.prisma.quickDraftPhoto.findMany({
      where: { attemptId },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  /** Faqat o'z urinishi, topshirilmagan va muddati o'tmagan paytda */
  private async ownOpen(userId: string, attemptId: string) {
    const a = await this.prisma.quickAttempt.findFirst({ where: { id: attemptId, userId } });
    if (!a) throw new NotFoundException("Urinish topilmadi");
    if (a.submittedAt || (a.deadlineAt && Date.now() >= a.deadlineAt.getTime()))
      throw new ConflictException("Test topshirilgan, qoralama oʻzgarmaydi");
    return a;
  }

  async add(userId: string, attemptId: string, body: unknown): Promise<{ id: string }> {
    if (!Buffer.isBuffer(body) || body.length === 0) throw new BadRequestException("Rasm yuboring");
    const image = sniffImage(body);
    if (!image) throw new BadRequestException("Faqat rasm (JPG, PNG, WEBP) qabul qilinadi");
    await this.ownOpen(userId, attemptId);
    const id = randomUUID();
    const path = await this.media.save("solutions", `draft-${id}`, body, image.ext);
    try {
      // Bir vaqtda bir nechta yuklansa ham limitdan oshmasin
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`draft:${attemptId}`}))`;
        if ((await tx.quickDraftPhoto.count({ where: { attemptId } })) >= MAX_DRAFT_PHOTOS)
          throw new ConflictException(`Koʻpi bilan ${MAX_DRAFT_PHOTOS} ta rasm`);
        await tx.quickDraftPhoto.create({ data: { id, attemptId, path, bytes: body.length } });
      });
    } catch (e) {
      await this.media.remove(path);
      throw e;
    }
    return { id };
  }

  async remove(userId: string, attemptId: string, photoId: string): Promise<void> {
    await this.ownOpen(userId, attemptId);
    const row = await this.prisma.quickDraftPhoto.findFirst({
      where: { id: photoId, attemptId },
      include: {
        attempt: { select: { testId: true, test: true, user: { select: PERSON_SELECT } } },
      },
    });
    if (!row) throw new NotFoundException("Rasm topilmadi");
    const { attempt, ...photo } = row;
    const title = `${personName(attempt.user)} · ${attempt.test.title}`;
    const data = { userId, testId: attempt.testId, photo };
    // T-412: rasm axlat qutisiga, fayli diskda qoladi
    await this.prisma.$transaction([
      trashRecord(this.prisma, { actorId: userId, entity: "DraftPhoto", entityId: photo.id, title, data }),
      this.prisma.quickDraftPhoto.delete({ where: { id: photo.id } }),
    ]);
  }

  /** O'quvchi o'zi, ota-onasi (tasdiqlangan) yoki xodim */
  async read(viewer: { id: string; role: RoleName }, photoId: string) {
    const p = await this.prisma.quickDraftPhoto.findUnique({
      where: { id: photoId },
      include: { attempt: { select: { userId: true } } },
    });
    if (!p) throw new NotFoundException("Rasm topilmadi");
    const staff = viewer.role === "TEACHER" || viewer.role === "ASSISTANT";
    if (!staff && p.attempt.userId !== viewer.id && !(await this.isParent(viewer.id, p.attempt.userId)))
      throw new NotFoundException("Rasm topilmadi");
    return this.media.read(p.path);
  }

  private async isParent(parentId: string, studentUserId: string): Promise<boolean> {
    const link = await this.prisma.parentLink.findFirst({
      where: { parentId, status: "APPROVED", student: { userId: studentUserId } },
      select: { id: true },
    });
    return !!link;
  }

  /** Ustoz ko'rinishi: rasmlar va AI xulosasi */
  async adminView(attemptId: string): Promise<AdminDraftView> {
    const [photos, r] = await Promise.all([
      this.ids(attemptId),
      this.prisma.quickDraftReview.findUnique({ where: { attemptId } }),
    ]);
    return {
      photos,
      review: r
        ? {
            status: r.status,
            verdict: draftVerdict.safeParse(r.verdict).data ?? null,
            flagged: r.flagged,
            disagreed: r.disagreed,
          }
        : null,
    };
  }

  /** «AI xulosasiga rozi emasman» belgisi: ustozning fikri yakuniy (BR-W06) */
  async disagree(actorId: string, testId: string, attemptId: string, disagreed: boolean): Promise<void> {
    const r = await this.prisma.quickDraftReview.findFirst({ where: { attemptId, attempt: { testId } } });
    if (!r) throw new NotFoundException("AI xulosasi topilmadi");
    if (r.status !== "DONE") throw new ForbiddenException("AI xulosasi hali tayyor emas");
    await this.prisma.quickDraftReview.update({
      where: { attemptId },
      data: disagreed
        ? { disagreed: true, disagreedById: actorId, disagreedAt: new Date() }
        : { disagreed: false, disagreedById: null, disagreedAt: null },
    });
    await this.audit.log({
      actorId,
      action: "quick.draft_disagree",
      entity: "QuickAttempt",
      entityId: attemptId,
      data: { disagreed },
    });
  }
}
