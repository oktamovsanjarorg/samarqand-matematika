import { ConflictException } from "@nestjs/common";
import { Prisma } from "@samarqand/db";
import { restoreParentRole } from "../parents/parent-role";

type Tx = Prisma.TransactionClient;
type Ids = Set<string>;

/** O'quvchi bilan birga o'chadigan hamma narsa (T-262): o'chirishdan oldin nusxasi olinadi */
const INCLUDE = {
  student: { include: { parents: true } },
  topicAttempts: { include: { answers: true } },
  payments: true,
  subscriptions: true,
  weeklyAttempts: { include: { answers: { include: { photos: true, aiReview: true } } } },
  quickAttempts: true,
  TutorChat: { include: { messages: true, photos: true } },
  mockAttempts: { include: { answers: true } },
  attendance: true,
  offlineAbsences: true,
  offlineResults: { select: { id: true } },
  messages: true,
  followUps: true,
} satisfies Prisma.UserInclude;

type Full = Prisma.UserGetPayload<{ include: typeof INCLUDE }>;
/** JSON ga yoziladigan ko'rinish: telegramId (BigInt) satr bo'lib saqlanadi */
export type StudentTrash = Omit<Full, "telegramId" | "messages" | "followUps" | "quickAttempts"> & {
  telegramId: string | null;
  /** T-358 dan oldin o'chirilganlarda yo'q */
  messages?: Full["messages"];
  /** T-361 dan oldin o'chirilganlarda yo'q */
  followUps?: Full["followUps"];
  /** T-395 dan oldin o'chirilganlarda yo'q */
  quickAttempts?: Full["quickAttempts"];
};

export async function studentSnapshot(tx: Tx, id: string): Promise<StudentTrash | null> {
  const u = await tx.user.findUnique({ where: { id }, include: INCLUDE });
  return u ? { ...u, telegramId: u.telegramId?.toString() ?? null } : null;
}

type Model =
  "user" | "group" | "topic" | "question" | "plan" | "weeklyTest" | "mockTest" | "offlineTest" | "quickTest";

/** Shu orada o'chib ketmagan yozuvlar (tiklashda bog'lanish tekshiriladi) */
async function alive(tx: Tx, model: Model, list: (string | null | undefined)[]): Promise<Ids> {
  const ids = [...new Set(list.filter((x): x is string => !!x))];
  if (!ids.length) return new Set();
  const q = { where: { id: { in: ids } }, select: { id: true } };
  const find: Record<Model, () => Promise<{ id: string }[]>> = {
    user: () => tx.user.findMany(q),
    group: () => tx.group.findMany(q),
    topic: () => tx.topic.findMany(q),
    question: () => tx.question.findMany(q),
    plan: () => tx.plan.findMany(q),
    weeklyTest: () => tx.weeklyTest.findMany(q),
    mockTest: () => tx.mockTest.findMany(q),
    offlineTest: () => tx.offlineTest.findMany(q),
    quickTest: () => tx.quickTest.findMany(q),
  };
  return new Set((await find[model]()).map((r) => r.id));
}

const keep = (set: Ids, v: string | null | undefined) => (v && set.has(v) ? v : null);
/** Json ustunidagi null DbNull bilan yoziladi */
const json = (v: unknown) => (v === null || v === undefined ? Prisma.DbNull : (v as Prisma.InputJsonValue));

async function restoreUser(tx: Tx, d: StudentTrash): Promise<void> {
  const taken = d.telegramId ? await tx.user.count({ where: { telegramId: BigInt(d.telegramId) } }) : 0;
  if (taken || (await tx.user.count({ where: { id: d.id } })))
    throw new ConflictException(
      "Bu oʻquvchi shu orada botga qayta kirgan: uni «Yangi oʻquvchilar»da birlashtiring",
    );
  await tx.user.create({
    data: {
      id: d.id,
      telegramId: d.telegramId ? BigInt(d.telegramId) : null,
      firstName: d.firstName,
      lastName: d.lastName,
      username: d.username,
      phone: d.phone,
      role: d.role,
      permissions: d.permissions,
      isBlocked: d.isBlocked,
      blockedReason: d.blockedReason,
      lastSeenAt: d.lastSeenAt,
      createdAt: d.createdAt,
    },
  });
  const { student } = d;
  if (!student) return;
  const { parents, ...profile } = student;
  const [groups, users] = await Promise.all([
    alive(tx, "group", [profile.groupId, profile.archivedGroupId]),
    alive(tx, "user", [profile.acceptedById, ...parents.flatMap((p) => [p.parentId, p.reviewedById])]),
  ]);
  const codeTaken = profile.parentCode
    ? await tx.studentProfile.count({ where: { parentCode: profile.parentCode } })
    : 0;
  await tx.studentProfile.create({
    data: {
      ...profile,
      groupId: keep(groups, profile.groupId),
      groupJoinedAt: keep(groups, profile.groupId) ? profile.groupJoinedAt : null,
      archivedGroupId: keep(groups, profile.archivedGroupId),
      acceptedById: keep(users, profile.acceptedById),
      parentCode: codeTaken ? null : profile.parentCode,
    },
  });
  const links = parents.filter((p) => users.has(p.parentId));
  await tx.parentLink.createMany({
    data: links.map((p) => ({ ...p, reviewedById: keep(users, p.reviewedById) })),
    skipDuplicates: true,
  });
  // T-372: farzandi qaytgan ota-ona yana ota-ona
  for (const l of links) if (l.status !== "REJECTED") await restoreParentRole(tx, l.parentId);
}

async function restorePayments(tx: Tx, d: StudentTrash): Promise<void> {
  const [plans, users] = await Promise.all([
    alive(tx, "plan", [...d.payments.map((p) => p.planId), ...d.subscriptions.map((s) => s.planId)]),
    alive(
      tx,
      "user",
      d.payments.flatMap((p) => [p.reviewedById, p.submittedById]),
    ),
  ]);
  const payments = d.payments.filter((p) => plans.has(p.planId));
  await tx.payment.createMany({
    data: payments.map((p) => ({
      ...p,
      reviewedById: keep(users, p.reviewedById),
      submittedById: keep(users, p.submittedById),
    })),
  });
  const paid = new Set(payments.map((p) => p.id));
  await tx.subscription.createMany({
    data: d.subscriptions
      .filter((s) => plans.has(s.planId))
      .map((s) => ({ ...s, paymentId: keep(paid, s.paymentId) })),
    skipDuplicates: true,
  });
}

async function restoreAttempts(tx: Tx, d: StudentTrash, questions: Ids): Promise<void> {
  const topics = await alive(
    tx,
    "topic",
    d.topicAttempts.map((a) => a.topicId),
  );
  for (const { answers, ...a } of d.topicAttempts.filter((x) => topics.has(x.topicId))) {
    await tx.topicAttempt.create({ data: a });
    await tx.topicAnswer.createMany({
      data: answers
        .filter((x) => questions.has(x.questionId))
        .map((x) => ({ ...x, response: json(x.response) })),
    });
  }
  const mocks = await alive(
    tx,
    "mockTest",
    d.mockAttempts.map((a) => a.mockTestId),
  );
  for (const { answers, ...a } of d.mockAttempts.filter((x) => mocks.has(x.mockTestId))) {
    await tx.mockAttempt.create({ data: a });
    await tx.mockAnswer.createMany({
      data: answers
        .filter((x) => questions.has(x.questionId))
        .map((x) => ({ ...x, response: json(x.response) })),
    });
  }
}

async function restoreWeekly(tx: Tx, d: StudentTrash, questions: Ids): Promise<void> {
  const [tests, users] = await Promise.all([
    alive(
      tx,
      "weeklyTest",
      d.weeklyAttempts.map((a) => a.weeklyTestId),
    ),
    alive(
      tx,
      "user",
      d.weeklyAttempts.flatMap((a) => a.answers.map((x) => x.reviewedById)),
    ),
  ]);
  for (const { answers, ...a } of d.weeklyAttempts.filter((x) => tests.has(x.weeklyTestId))) {
    await tx.weeklyAttempt.create({ data: a });
    const kept = answers.filter((x) => questions.has(x.questionId));
    await tx.weeklyAnswer.createMany({
      data: kept.map(({ photos: _p, aiReview: _r, ...x }) => ({
        ...x,
        response: json(x.response),
        reviewedById: keep(users, x.reviewedById),
      })),
    });
    await tx.solutionPhoto.createMany({ data: kept.flatMap((x) => x.photos) });
    const reviews = kept.flatMap((x) => (x.aiReview ? [x.aiReview] : []));
    await tx.aiReview.createMany({ data: reviews.map((r) => ({ ...r, verdict: json(r.verdict) })) });
  }
}

async function restoreRest(tx: Tx, d: StudentTrash, questions: Ids): Promise<void> {
  for (const { messages, photos, ...c } of d.TutorChat) {
    await tx.tutorChat.create({ data: { ...c, questionId: keep(questions, c.questionId) } });
    await tx.tutorMessage.createMany({ data: messages });
    await tx.tutorPhoto.createMany({ data: photos });
  }
  const [groups, users, tests] = await Promise.all([
    alive(
      tx,
      "group",
      d.attendance.map((a) => a.groupId),
    ),
    alive(
      tx,
      "user",
      d.attendance.map((a) => a.markedById),
    ),
    alive(
      tx,
      "offlineTest",
      d.offlineAbsences.map((a) => a.offlineTestId),
    ),
  ]);
  await tx.attendance.createMany({
    data: d.attendance
      .filter((a) => groups.has(a.groupId))
      .map((a) => ({ ...a, markedById: keep(users, a.markedById) })),
    skipDuplicates: true,
  });
  await tx.offlineAbsence.createMany({
    data: d.offlineAbsences.filter((a) => tests.has(a.offlineTestId)),
    skipDuplicates: true,
  });
  // Offline natija qatori shu orada boshqa o'quvchiga biriktirilmagan bo'lsa qaytadi
  await tx.offlineResult.updateMany({
    where: { id: { in: d.offlineResults.map((r) => r.id) }, userId: null },
    data: { userId: d.id },
  });
}

async function restoreQuick(tx: Tx, d: StudentTrash): Promise<void> {
  const rows = d.quickAttempts ?? [];
  const tests = await alive(
    tx,
    "quickTest",
    rows.map((a) => a.testId),
  );
  await tx.quickAttempt.createMany({
    data: rows
      .filter((a) => tests.has(a.testId))
      .map((a) => ({
        ...a,
        answers: a.answers as Prisma.InputJsonValue,
        states: a.states as Prisma.InputJsonValue,
      })),
  });
}

/** Ustoz bilan yozishma (T-358) va qarz bo'yicha ishlar (T-361): yozgan xodim o'chgan bo'lsa ismsiz */
async function restoreMessages(tx: Tx, d: StudentTrash): Promise<void> {
  const rows = d.messages ?? [];
  const works = d.followUps ?? [];
  const users = await alive(tx, "user", [...rows.map((m) => m.authorId), ...works.map((w) => w.createdById)]);
  await tx.directMessage.createMany({
    data: rows.map((m) => ({ ...m, authorId: keep(users, m.authorId) })),
  });
  await tx.paymentFollowUp.createMany({
    data: works.map((w) => ({ ...w, createdById: keep(users, w.createdById) })),
  });
}

/**
 * O'quvchini tiklash (T-262). Shu orada o'chib ketgan narsaga (guruh, test, savol, tarif, xodim) bog'langan
 * yozuv tiklanmaydi yoki bog'lanishi uziladi; o'quvchi botga qayta kirgan bo'lsa 409.
 */
export async function restoreStudent(tx: Tx, d: StudentTrash): Promise<void> {
  await restoreUser(tx, d);
  await restorePayments(tx, d);
  const questions = await alive(tx, "question", [
    ...d.topicAttempts.flatMap((a) => a.answers.map((x) => x.questionId)),
    ...d.mockAttempts.flatMap((a) => a.answers.map((x) => x.questionId)),
    ...d.weeklyAttempts.flatMap((a) => a.answers.map((x) => x.questionId)),
    ...d.TutorChat.map((c) => c.questionId),
  ]);
  await restoreAttempts(tx, d, questions);
  await restoreWeekly(tx, d, questions);
  await restoreRest(tx, d, questions);
  await restoreMessages(tx, d);
  await restoreQuick(tx, d);
}
