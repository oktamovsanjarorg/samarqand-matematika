import type { Prisma } from "@samarqand/db";

/** Hali yopilmagan e'lon qilingan haftalik yoki mock testdagi savol (BR-W08, BR-M06) */
export function heldQuestion(now = new Date()): Prisma.QuestionWhereInput {
  const open = { isPublished: true, closesAt: { gt: now } };
  return {
    OR: [
      { weeklyQuestions: { some: { weeklyTest: open } } },
      { mockQuestions: { some: { mockTest: open } } },
    ],
  };
}
