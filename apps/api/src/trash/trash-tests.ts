import { ConflictException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { alive, json, keep, needFirst, type Tx } from "./trash-guard";

/** O'chirilgan testlar (T-412): tez, haftalik va mock test hamda tez test sahifasi */

export const QUICK_ATTEMPT = { draftPhotos: true, draftReview: true } satisfies Prisma.QuickAttemptInclude;
export type QuickAttemptRow = Prisma.QuickAttemptGetPayload<{ include: typeof QUICK_ATTEMPT }>;

export interface QuickTrash {
  test: Prisma.QuickTestUncheckedCreateInput;
  attempts: QuickAttemptRow[];
}

export async function quickSnapshot(tx: Tx, id: string) {
  const t = await tx.quickTest.findUnique({
    where: { id },
    include: { attempts: { include: QUICK_ATTEMPT } },
  });
  if (!t) return null;
  const { attempts, ...test } = t;
  return { test, attempts };
}

/** Urinishlar qoralama rasmlari va AI tahlili bilan; test va o'quvchi tiklashida bir xil */
export async function restoreQuickAttempts(tx: Tx, rows: QuickAttemptRow[]): Promise<void> {
  const users = await alive(
    tx,
    "user",
    rows.flatMap((a) => [a.userId, a.draftReview?.disagreedById]),
  );
  const kept = rows.filter((a) => users.has(a.userId));
  await tx.quickAttempt.createMany({
    data: kept.map(({ draftPhotos: _p, draftReview: _r, ...a }) => ({
      ...a,
      answers: a.answers as Prisma.InputJsonValue,
      states: a.states as Prisma.InputJsonValue,
    })),
  });
  // T-412 dan oldingi o'quvchi nusxalarida rasm va tahlil yo'q
  await tx.quickDraftPhoto.createMany({ data: kept.flatMap((a) => a.draftPhotos ?? []) });
  const reviews = kept.flatMap((a) => (a.draftReview ? [a.draftReview] : []));
  await tx.quickDraftReview.createMany({
    data: reviews.map((r) => ({
      ...r,
      verdict: json(r.verdict),
      disagreedById: keep(users, r.disagreedById),
    })),
  });
}

export async function restoreQuickTest(tx: Tx, d: QuickTrash): Promise<void> {
  await needFirst(
    tx,
    d.attempts.map((a) => a.userId),
  );
  const users = await alive(tx, "user", [d.test.createdById]);
  await tx.quickTest.create({ data: { ...d.test, createdById: keep(users, d.test.createdById) } });
  await restoreQuickAttempts(tx, d.attempts);
}

export interface PageTrash {
  testId: string;
  path: string;
  index: number;
}

export async function restoreQuickPage(tx: Tx, d: PageTrash): Promise<void> {
  await needFirst(tx, [d.testId]);
  const t = await tx.quickTest.findUnique({ where: { id: d.testId }, select: { pages: true } });
  if (!t) throw new ConflictException("Test oʻchirilgan: sahifani tiklab boʻlmaydi");
  const pages = [...t.pages.slice(0, d.index), d.path, ...t.pages.slice(d.index)];
  await tx.quickTest.update({ where: { id: d.testId }, data: { pages } });
}

export interface WeeklyTrash {
  test: Prisma.WeeklyTestUncheckedCreateInput;
  questions: Prisma.WeeklyQuestionCreateManyInput[];
}

export async function weeklySnapshot(tx: Tx, id: string) {
  const t = await tx.weeklyTest.findUnique({ where: { id }, include: { questions: true } });
  if (!t) return null;
  const { questions, ...test } = t;
  return { test, questions };
}

export async function restoreWeeklyTest(tx: Tx, d: WeeklyTrash): Promise<void> {
  await needFirst(
    tx,
    d.questions.map((q) => q.questionId),
  );
  await tx.weeklyTest.create({ data: d.test });
  await tx.weeklyQuestion.createMany({ data: d.questions });
}

export interface MockTrash {
  test: Prisma.MockTestUncheckedCreateInput;
  questions: Prisma.MockQuestionCreateManyInput[];
}

export async function mockSnapshot(tx: Tx, id: string) {
  const t = await tx.mockTest.findUnique({ where: { id }, include: { questions: true } });
  if (!t) return null;
  const { questions, ...test } = t;
  return { test, questions };
}

export async function restoreMockTest(tx: Tx, d: MockTrash): Promise<void> {
  await needFirst(
    tx,
    d.questions.map((q) => q.questionId),
  );
  const { templateId } = d.test;
  const template = templateId ? await tx.examTemplate.count({ where: { id: templateId } }) : 0;
  await tx.mockTest.create({
    data: {
      ...d.test,
      template: d.test.template as Prisma.InputJsonValue,
      templateId: template ? templateId : null,
    },
  });
  await tx.mockQuestion.createMany({ data: d.questions });
}
