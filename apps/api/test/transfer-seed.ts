import type { PrismaClient } from "@samarqand/db";
import { randomUUID } from "node:crypto";

const DATE = new Date("2026-12-07T00:00:00Z");
/** Har chaqiruvda boshqa qiymat: faylda aynan shu ustun chiqqanini bilish uchun */
let seq = Math.floor(Math.random() * 1e6) * 1000;
const num = () => 1_000_000 + (seq++ % 90_000_000);
const text = (what: string) => `${what}-${num()}`;
const when = () => new Date(Date.UTC(2026, 9, 1) + num() * 7);

/** Xodim: ismi u yozilgan ustun nomi, faylda id o'rniga ism chiqadi */
export const STAFF = [
  "acceptedById",
  "reviewedById",
  "createdById",
  "markedById",
  "submittedById",
  "paidById",
];

/** Bazaning har jadvalida bitta yozuv, hamma ustuni to'la (T-417) */
export async function seedEverything(prisma: PrismaClient, path: () => string) {
  const staff = Object.fromEntries(
    await Promise.all(
      STAFF.map(async (f) => [f, (await prisma.user.create({ data: { firstName: `Xodim ${f}` } })).id]),
    ),
  ) as Record<string, string>;
  const person = () => ({
    ...{ telegramId: BigInt(7_000_000_000 + num()), firstName: text("Ism"), lastName: text("Fam") },
    ...{ username: text("user"), phone: `+99890${num()}`, salaryUzs: num(), isBlocked: true },
    ...{
      blockedReason: text("sabab"),
      lastSeenAt: when(),
      createdAt: when(),
      permissions: ["CHATS" as const],
    },
  });
  const group = await prisma.group.create({
    data: {
      ...{
        name: text("Guruh"),
        schedule: text("Jadval"),
        priceUzs: num(),
        billingMode: "TERM",
        billingDay: 17,
      },
      ...{ termEndsAt: new Date("2027-05-19T00:00:00Z"), createdAt: when() },
    },
  });
  const user = await prisma.user.create({ data: person() });
  const parent = await prisma.user.create({ data: { ...person(), role: "PARENT" } });
  const profile = await prisma.studentProfile.create({
    data: {
      ...{
        userId: user.id,
        fullName: text("Toliq"),
        acceptedAt: when(),
        acceptedById: staff.acceptedById ?? "",
      },
      ...{ groupId: group.id, parentPhones: [`+99891${num()}`], discountPct: 37, discountUzs: num() },
      ...{ createdAt: when(), parentCode: `maxfiy-${num()}`, accessMode: "FREE" },
    },
  });
  const ids = { userId: user.id, studentId: profile.id, parentId: parent.id, groupId: group.id };
  await prisma.parentLink.create({
    data: {
      ...{ parentId: parent.id, studentId: profile.id, phone: `+99893${num()}`, flags: [text("belgi")] },
      ...{ reviewedById: staff.reviewedById ?? "", reviewedAt: when(), rejectReason: text("rad") },
    },
  });
  const plan = await prisma.plan.create({
    data: { name: text("Tarif"), priceUzs: num(), durationDays: 43, description: text("izoh") },
  });
  const payment = await prisma.payment.create({
    data: {
      ...{ userId: user.id, planId: plan.id, amountUzs: num(), status: "APPROVED", receiptPath: path() },
      ...{ payerNote: text("izoh"), reviewNote: text("qaror"), reviewedAt: when(), createdAt: when() },
      ...{ reviewedById: staff.reviewedById ?? "", submittedById: staff.submittedById ?? "" },
    },
  });
  await prisma.subscription.create({
    data: { userId: user.id, planId: plan.id, paymentId: payment.id, startsAt: when(), endsAt: when() },
  });
  await prisma.paymentFollowUp.create({
    data: {
      ...{
        userId: user.id,
        kind: "PROMISE",
        note: text("vada"),
        promisedAt: new Date("2027-03-14T00:00:00Z"),
      },
      ...{ createdById: staff.createdById ?? "", createdAt: when() },
    },
  });
  await prisma.attendance.create({
    data: {
      ...{ userId: user.id, groupId: group.id, date: DATE, status: "LATE", homework: "PARTIAL" },
      ...{ note: text("davomat"), markedById: staff.markedById ?? "" },
    },
  });
  await prisma.staffSalary.create({
    data: {
      ...{ staffId: user.id, month: "2026-11", amountUzs: num(), note: text("oylik"), paidAt: when() },
      paidById: staff.paidById ?? "",
    },
  });
  await seedTalk(prisma, { ...ids, author: staff.createdById ?? "" }, path);
  const tests = await seedTests(prisma, { ...ids, staff }, path);
  return { ...ids, ...tests, planId: plan.id, staff: Object.values(staff) };
}

type Ids = { userId: string; groupId: string };

async function seedTalk(prisma: PrismaClient, x: Ids & { author: string }, path: () => string) {
  const { userId, groupId, author } = x;
  await prisma.directMessage.create({
    data: {
      ...{
        userId,
        direction: "OUT",
        text: text("xabar"),
        authorId: author,
        handledAt: when(),
        createdAt: when(),
      },
    },
  });
  const say = { text: text("elon"), audience: "all", groupId, groupIds: [groupId], createdById: author };
  await prisma.broadcast.create({
    data: {
      ...{
        ...say,
        photo: path().replace("broadcast/", ""),
        recipients: num(),
        sent: num(),
        recalledAt: when(),
      },
      deliveries: { create: { userId, messageId: 5, chatId: 5n } },
    },
  });
  await prisma.broadcastPlan.create({
    data: { ...say, text: text("reja"), photo: path().replace("broadcast/", ""), sendAt: when() },
  });
}

async function seedTests(
  prisma: PrismaClient,
  x: Ids & { staff: Record<string, string> },
  path: () => string,
) {
  const { userId, groupId, staff } = x;
  const author = staff.createdById ?? "";
  const course = await prisma.course.create({
    data: { title: text("Kurs"), description: text("kurs"), isPublished: true, createdAt: when() },
  });
  const topic = await prisma.topic.create({ data: { courseId: course.id, title: text("Mavzu") } });
  await prisma.lesson.create({
    data: {
      ...{ topicId: topic.id, title: text("Dars"), body: text("matn"), videoUrl: text("video") },
      ...{ announcedAt: when(), createdAt: when() },
    },
  });
  const question = await prisma.question.create({
    data: {
      ...{ topicId: topic.id, type: "SINGLE", text: text("savol"), content: { options: [text("variant")] } },
      ...{ answer: { optionId: text("kalit") }, solution: text("yechim"), skills: [text("konikma")] },
      ...{ difficulty: 3, createdAt: when() },
    },
  });
  const questionId = question.id;
  const own = { response: { value: text("javob") }, result: "WRONG" as const, order: 0, questionId };
  await prisma.topicAttempt.create({
    data: {
      ...{ userId, topicId: topic.id, startedAt: when(), submittedAt: when(), correct: num() },
      answers: { create: own },
    },
  });
  const template = { name: text("Shablon"), durationMin: num(), scaleMax: num() };
  const exam = await prisma.examTemplate.create({
    data: { ...template, sections: [{ title: text("bolim") }], grades: [{ name: text("daraja") }] },
  });
  const span = { opensAt: when(), closesAt: when(), isPublished: true, closedAt: when(), createdAt: when() };
  const weekly = await prisma.weeklyTest.create({
    data: { ...span, title: text("Haftalik"), questions: { create: { questionId, order: 0 } } },
  });
  const mock = await prisma.mockTest.create({
    data: {
      ...{
        ...span,
        title: text("Mock"),
        templateId: exam.id,
        template: { name: text("nusxa") },
        raschN: num(),
      },
      questions: { create: { questionId, order: 0, section: 0, raschB: 1.2345 } },
    },
  });
  const away = { awayCount: num(), awayMs: num(), startedAt: when(), submittedAt: when() };
  const done = await prisma.weeklyAttempt.create({
    data: {
      ...{ userId, weeklyTestId: weekly.id, ...away, correct: num(), score: num() },
      answers: {
        create: {
          ...{ ...own, teacherPoints: num(), teacherNote: text("ustoz"), reviewedAt: when() },
          reviewedById: staff.reviewedById ?? "",
        },
      },
    },
  });
  const key = { attemptId: done.id, questionId };
  await prisma.solutionPhoto.create({ data: { ...key, id: randomUUID(), path: path(), bytes: 1 } });
  await prisma.aiReview.create({
    data: { ...key, status: "DONE", verdict: { note: text("hukm") }, provider: text("ai"), doneAt: when() },
  });
  await prisma.mockAttempt.create({
    data: {
      ...{ userId, mockTestId: mock.id, ...away, deadline: when(), raw: 12.625, scaled: 61.375 },
      answers: { create: { ...own, section: 0 } },
    },
  });
  const quick = await prisma.quickTest.create({
    data: {
      ...{
        title: text("Tez"),
        questionCount: num(),
        sections: [{ title: text("qism") }],
        answerKey: [text("k")],
      },
      ...{ pages: [path(), path()], bank: [{ text: text("bank") }], groupIds: [groupId], opensAt: when() },
      ...{
        closesAt: when(),
        durationMin: num(),
        publishedAt: when(),
        createdById: author,
        createdAt: when(),
      },
    },
  });
  await prisma.quickAttempt.create({
    data: {
      ...{ userId, testId: quick.id, answers: { "1": text("j") }, startedAt: when(), deadlineAt: when() },
      ...{ submittedAt: when(), score: num(), maxScore: num(), correct: num(), wrong: num(), blank: num() },
      ...{ states: [text("holat")], draftPhotos: { create: { id: randomUUID(), path: path(), bytes: 1 } } },
      draftReview: {
        create: { status: "DONE", verdict: { a: text("qoralama") }, flagged: num(), provider: text("ai") },
      },
    },
  });
  const chat = await prisma.tutorChat.create({
    data: {
      ...{ userId, mode: "REVIEW", questionId, attemptId: done.id },
      messages: { create: { role: "USER", text: text("suhbat"), createdAt: when() } },
    },
    include: { messages: true },
  });
  const messageId = chat.messages[0]?.id ?? "";
  const photo = { chatId: chat.id, bytes: 1 };
  await prisma.tutorPhoto.create({ data: { ...photo, id: randomUUID(), path: path(), messageId } });
  const paper = await prisma.offlineTest.create({
    data: {
      ...{ title: text("Qogoz"), date: new Date("2026-11-23T00:00:00Z"), groupId, groupIds: [groupId] },
      ...{
        format: text("matrix"),
        questionCount: num(),
        sections: [{ title: text("fan") }],
        scaleMax: num(),
      },
      ...{ rasch: { n: num() }, publishedAt: when(), createdById: author, createdAt: when() },
      results: {
        create: {
          ...{ userId, line: num(), name: text("qator"), phone: `+99894${num()}`, answers: "cwbbbbbc" },
          ...{ correct: num(), wrong: num(), blank: num(), percent: 12.5, score: 33.125, grade: text("A") },
        },
      },
      absences: { create: { userId, note: text("kelmadi"), parents: num(), notifiedAt: when() } },
    },
  });
  return { courseId: course.id, weeklyId: weekly.id, mockId: mock.id, quickId: quick.id, paperId: paper.id };
}
