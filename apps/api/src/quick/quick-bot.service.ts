import { BadRequestException, Injectable } from "@nestjs/common";
import {
  botKeyFor,
  effectivePermissions,
  QUICK_TARGETS_MAX,
  type QuickAttachBody,
  type QuickAttachResult,
  type QuickTargetsResult,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { AdminQuickService } from "./admin-quick.service";
import { TelegramFiles } from "./telegram-files";
import { asKey, asSections, keyMissing } from "./quick-views";

type Test = { id: string; title: string; questionCount: number; sections: unknown; answerKey: unknown };

const BAD_FILE = "Rasmni olib boʻlmadi: JPG, PNG yoki WEBP, 10 MB gacha";

/**
 * T-342: xodim botga kalit yoki sahifa rasmini yubordi, "Qaysi testga biriktiray?" tugmasini bosdi.
 * Paneldagi bilan bir xil amallar (AdminQuickService): kalit versiyasi, qayta baholash, audit (BR-QT03).
 */
@Injectable()
export class QuickBotService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly admin: AdminQuickService,
    private readonly files: TelegramFiles,
    private readonly audit: AuditService,
  ) {}

  /** Faol ustoz yoki "Testlar" huquqli yordamchi; boshqa har kim null */
  private async staffId(telegramId: number): Promise<string | null> {
    const u = await this.prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
      select: { id: true, role: true, isBlocked: true, permissions: true },
    });
    if (!u || u.isBlocked) return null;
    return effectivePermissions(u.role, u.permissions).includes("TESTS") ? u.id : null;
  }

  /** Eng yangi tez testlar (tugmalar uchun) */
  async targets(telegramId: number): Promise<QuickTargetsResult> {
    if (!(await this.staffId(telegramId))) return { status: "forbidden" };
    const rows = await this.prisma.quickTest.findMany({
      orderBy: { createdAt: "desc" },
      take: QUICK_TARGETS_MAX,
      select: { id: true, title: true, questionCount: true, answerKey: true, pages: true },
    });
    return {
      status: "ok",
      tests: rows.map((t) => ({
        id: t.id,
        title: t.title,
        questionCount: t.questionCount,
        pageCount: t.pages.length,
        keyMissing: keyMissing(asKey(t.answerKey, t.questionCount)),
      })),
    };
  }

  async attach(b: QuickAttachBody): Promise<QuickAttachResult> {
    const actorId = await this.staffId(b.from.id);
    if (!actorId) return { status: "forbidden" };
    const t = await this.prisma.quickTest.findUnique({
      where: { id: b.testId },
      select: {
        id: true,
        title: true,
        questionCount: true,
        sections: true,
        answerKey: true,
        keyVersion: true,
      },
    });
    if (!t) return { status: "missing" };
    if (b.key) return this.setKey(actorId, t, b.key);
    return this.addPages(actorId, t, b.fileIds ?? []);
  }

  /** BR-QT06: xato bo'lsa saqlanmaydi; BR-QT03: o'zgarsa versiya oshadi, topshirilganlar qayta baholanadi */
  private async setKey(actorId: string, t: Test & { keyVersion: number }, text: string) {
    const prev = asKey(t.answerKey, t.questionCount);
    const r = botKeyFor(text, { questionCount: t.questionCount, sections: asSections(t.sections), prev });
    if (!r.key) return { status: "invalid" as const, title: t.title, errors: r.errors };
    const d = await this.admin.setKey(actorId, t.id, r.key);
    return {
      status: "key" as const,
      title: t.title,
      regraded: d.keyVersion > t.keyVersion ? d.submitted : 0,
    };
  }

  /** Rasmlar ketma-ket test oxiriga qo'shiladi (albom tartibida) */
  private async addPages(actorId: string, t: Test, fileIds: string[]): Promise<QuickAttachResult> {
    let added = 0;
    let pageCount = 0;
    const errors = new Set<string>();
    for (const fileId of fileIds) {
      const body = await this.files.download(fileId);
      if (!body) {
        errors.add(BAD_FILE);
        continue;
      }
      try {
        pageCount = (await this.admin.addPage(t.id, body)).pageCount;
        added++;
      } catch (e) {
        if (!(e instanceof BadRequestException)) throw e;
        errors.add(e.message.startsWith("Ko") ? e.message : BAD_FILE);
      }
    }
    if (!added) return { status: "invalid", title: t.title, errors: [...errors] };
    await this.audit.log({
      actorId,
      action: "quick.pages",
      entity: "QuickTest",
      entityId: t.id,
      data: { added, via: "bot" },
    });
    return { status: "pages", title: t.title, added, failed: fileIds.length - added, pageCount };
  }
}
