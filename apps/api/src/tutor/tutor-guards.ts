import { ForbiddenException } from "@nestjs/common";
import { ERROR_CODES } from "@samarqand/shared";
import type { PrismaService } from "../prisma/prisma.service";

/** Muddatsiz tez test tashlab ketilsa, yordamchi shuncha vaqtdan keyin qayta ochiladi */
const OPEN_ENDED_MS = 24 * 3600_000;

const forbid = (message: string) => new ForbiddenException({ code: ERROR_CODES.AI_BLOCKED, message });
export const blocked = () => forbid("Bu savol ochiq testda. Test yopilgach birga koʻrib chiqamiz");

/** Ochiq (nashr qilingan, oyna ichidagi) haftalik test yoki mock (BR-T01) */
const openWindow = (now: Date) => ({ isPublished: true, opensAt: { lte: now }, closesAt: { gt: now } });

/** BR-T01: savol ochiq haftalik testda yoki mock'da bo'lsa yordam yo'q */
export async function guardOpenQuestion(prisma: PrismaService, questionId: string, now: Date) {
  const [weekly, mock] = await Promise.all([
    prisma.weeklyQuestion.count({ where: { questionId, weeklyTest: openWindow(now) } }),
    prisma.mockQuestion.count({ where: { questionId, mockTest: openWindow(now) } }),
  ]);
  if (weekly || mock) throw blocked();
}

/**
 * Test yechilayotganda yordamchi butunlay o'chiq: mock (BR-M06) va tez test (BR-T01, T-353).
 * Tez test savollari faylda (rasm, PDF), matni bazada yo'q: savolni solishtirib bo'lmaydi.
 */
export async function guardRunningTest(prisma: PrismaService, userId: string, now: Date) {
  const running = { userId, submittedAt: null };
  const [mock, quick] = await Promise.all([
    prisma.mockAttempt.count({ where: { ...running, deadline: { gt: now } } }),
    prisma.quickAttempt.count({
      where: {
        ...running,
        OR: [
          { deadlineAt: { gt: now } },
          { deadlineAt: null, startedAt: { gt: new Date(now.getTime() - OPEN_ENDED_MS) } },
        ],
      },
    }),
  ]);
  if (mock) throw forbid("Mock paytida yordamchi oʻchiq");
  if (quick) throw forbid("Test yechayotganingda yordamchi oʻchiq. Testni topshirgach savolingni ber");
}

/** Hozir ochiq haftalik va mock savollari matni (BR-T01) */
export async function openQuestions(prisma: PrismaService, now: Date): Promise<string[]> {
  const select = { question: { select: { text: true } } };
  const [weekly, mock] = await Promise.all([
    prisma.weeklyQuestion.findMany({ where: { weeklyTest: openWindow(now) }, select }),
    prisma.mockQuestion.findMany({ where: { mockTest: openWindow(now) }, select }),
  ]);
  return [...weekly, ...mock].map((o) => o.question.text);
}
