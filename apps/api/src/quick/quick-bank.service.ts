import { ConflictException, Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { QUICK_BANK_TYPES, bankItem, buildBankTest, type QuickFromBankInput } from "@samarqand/shared";
import { randomInt } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";

/** Tasodifiy tartib (Fisher–Yates): har safar boshqa savollar to'plami */
function shuffled<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

const json = (v: unknown) => v as Prisma.InputJsonValue;

/**
 * T-343: savollar bankidan tez test. Tanlangan mavzular va qiyinlikdagi tekshirsa bo'ladigan savollardan
 * N tasi tasodifan olinadi; kalit bankdagi javobdan, o'quvchiga faqat matn va variantlar nusxasi (BR-QT01).
 */
@Injectable()
export class QuickBankService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(actorId: string, input: QuickFromBankInput): Promise<{ id: string }> {
    const rows = await this.prisma.question.findMany({
      where: {
        topicId: { in: input.topicIds },
        type: { in: [...QUICK_BANK_TYPES] },
        ...(input.difficulty ? { difficulty: input.difficulty } : {}),
      },
      select: { id: true, type: true, text: true, content: true, answer: true },
    });
    const items = rows.map(bankItem).filter((x) => x !== null);
    if (!items.length) throw new ConflictException("Tanlangan mavzu va qiyinlikda tez testga mos savol yoʻq");
    if (items.length < input.count)
      throw new ConflictException(`Bankda faqat ${items.length} ta mos savol bor: sonini kamaytiring`);
    const t = buildBankTest(shuffled(items).slice(0, input.count));
    const created = await this.prisma.quickTest.create({
      data: {
        title: input.title,
        questionCount: t.questionCount,
        sections: json(t.sections),
        answerKey: json(t.key),
        bank: json(t.bank),
        createdById: actorId,
      },
    });
    await this.audit.log({
      actorId,
      action: "quick.create",
      entity: "QuickTest",
      entityId: created.id,
      data: { fromBank: { topicIds: input.topicIds, difficulty: input.difficulty, count: input.count } },
    });
    return { id: created.id };
  }
}
