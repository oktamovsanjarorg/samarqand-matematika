import { ConflictException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { MAX_DRAFT_PHOTOS, MAX_SOLUTION_PHOTOS } from "@samarqand/shared";
import { alive, keep, needFirst, type Tx } from "./trash-guard";

/** Yakka yozuvlar (T-412): chek, obuna davri, ish haqi, davomat, rejalashtirilgan e'lon, rasmlar */

export interface PaymentTrash {
  payment: Prisma.PaymentUncheckedCreateInput;
}

export async function restorePayment(tx: Tx, { payment }: PaymentTrash): Promise<void> {
  await needFirst(tx, [payment.userId]);
  const users = await alive(tx, "user", [payment.userId, payment.submittedById, payment.reviewedById]);
  if (!users.has(payment.userId)) throw new ConflictException("Oʻquvchi oʻchirilgan: tiklab boʻlmaydi");
  if (await tx.payment.count({ where: { userId: payment.userId, status: "PENDING" } }))
    throw new ConflictException("Oʻquvchining boshqa cheki tekshirilmoqda: avval uni koʻrib chiqing");
  await tx.payment.create({
    data: {
      ...payment,
      submittedById: keep(users, payment.submittedById),
      reviewedById: keep(users, payment.reviewedById),
    },
  });
}

/** BR-B08 bekor qilishidan oldingi holat: chek qarori, obuna davri va keyingilar surilgan vaqt */
export interface RevokeTrash {
  payment: { id: string; reviewedById: string | null; reviewedAt: string | null; reviewNote: string | null };
  subscription: Prisma.SubscriptionUncheckedCreateInput & { userId: string };
  shiftMs: number;
}

/** Bekor qilishning teskarisi: keyingi davrlar orqaga suriladi (kun ustma-ust tushmaydi), davr qaytadi */
export async function restoreRevoke(tx: Tx, d: RevokeTrash): Promise<void> {
  const { subscription: sub, payment } = d;
  await needFirst(tx, [sub.userId]);
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`subscription:${sub.userId}`}))`;
  const users = await alive(tx, "user", [payment.reviewedById]);
  const { count } = await tx.payment.updateMany({
    where: { id: payment.id, status: "REJECTED" },
    data: {
      status: "APPROVED",
      reviewedById: keep(users, payment.reviewedById),
      reviewedAt: payment.reviewedAt,
      reviewNote: payment.reviewNote,
    },
  });
  if (!count) throw new ConflictException("Toʻlov topilmadi yoki holati oʻzgargan");
  const later = d.shiftMs
    ? await tx.subscription.findMany({
        where: { userId: sub.userId, startsAt: { gte: new Date(sub.startsAt) } },
        select: { id: true, startsAt: true, endsAt: true },
      })
    : [];
  for (const l of later)
    await tx.subscription.update({
      where: { id: l.id },
      data: {
        startsAt: new Date(l.startsAt.getTime() + d.shiftMs),
        endsAt: new Date(l.endsAt.getTime() + d.shiftMs),
      },
    });
  await tx.subscription.create({ data: sub });
}

export interface SalaryTrash {
  salary: Prisma.StaffSalaryUncheckedCreateInput;
}

export async function restoreSalary(tx: Tx, { salary }: SalaryTrash): Promise<void> {
  const users = await alive(tx, "user", [salary.staffId, salary.paidById]);
  if (!users.has(salary.staffId)) throw new ConflictException("Xodim topilmadi: tiklab boʻlmaydi");
  if (await tx.staffSalary.count({ where: { staffId: salary.staffId, month: salary.month } }))
    throw new ConflictException("Bu oy uchun oylik qayta chiqarilgan");
  await tx.staffSalary.create({ data: { ...salary, paidById: keep(users, salary.paidById) } });
}

export interface AttendanceTrash {
  rows: (Prisma.AttendanceCreateManyInput & { userId: string })[];
}

/** Shu kun qayta belgilangan bo'lsa yangi belgi qoladi. Xabar qayta yuborilmaydi */
export async function restoreAttendance(tx: Tx, { rows }: AttendanceTrash): Promise<void> {
  await needFirst(
    tx,
    rows.flatMap((r) => [r.userId, r.groupId]),
  );
  const [users, groups] = await Promise.all([
    alive(
      tx,
      "user",
      rows.flatMap((r) => [r.userId, r.markedById]),
    ),
    alive(
      tx,
      "group",
      rows.map((r) => r.groupId),
    ),
  ]);
  const { count } = await tx.attendance.createMany({
    data: rows
      .filter((r) => users.has(r.userId) && groups.has(r.groupId))
      .map((r) => ({
        ...r,
        markedById: keep(users, r.markedById),
        notifiedStatus: null,
        notifiedHomework: null,
        notifiedNote: null,
      })),
    skipDuplicates: true,
  });
  if (!count) throw new ConflictException("Bu kun qayta belgilangan yoki oʻquvchi guruhi yoʻq");
}

export interface PlanTrash {
  plan: Prisma.BroadcastPlanUncheckedCreateInput;
}

export async function restoreBroadcastPlan(tx: Tx, { plan }: PlanTrash): Promise<void> {
  // O'tgan vaqtli e'lon tiklansa darhol hammaga ketib qolardi
  if (new Date(plan.sendAt) <= new Date())
    throw new ConflictException("Yuborish vaqti oʻtgan: matnni yangi eʼlon sifatida yuboring");
  const users = await alive(tx, "user", [plan.createdById]);
  await tx.broadcastPlan.create({ data: { ...plan, createdById: keep(users, plan.createdById) } });
}

export interface SolutionPhotoTrash {
  userId: string;
  testId: string;
  photo: Prisma.SolutionPhotoUncheckedCreateInput;
}

export async function restoreSolutionPhoto(tx: Tx, d: SolutionPhotoTrash): Promise<void> {
  await needFirst(tx, [d.userId, d.testId, d.photo.questionId]);
  const where = { attemptId: d.photo.attemptId, questionId: d.photo.questionId };
  if (!(await tx.weeklyAnswer.count({ where })))
    throw new ConflictException("Test urinishi topilmadi: rasmni tiklab boʻlmaydi");
  if ((await tx.solutionPhoto.count({ where })) >= MAX_SOLUTION_PHOTOS)
    throw new ConflictException(`Savolda allaqachon ${MAX_SOLUTION_PHOTOS} ta rasm bor`);
  await tx.solutionPhoto.create({ data: d.photo });
}

export interface DraftPhotoTrash {
  userId: string;
  testId: string;
  photo: Prisma.QuickDraftPhotoUncheckedCreateInput;
}

export async function restoreDraftPhoto(tx: Tx, d: DraftPhotoTrash): Promise<void> {
  await needFirst(tx, [d.userId, d.testId]);
  const { attemptId } = d.photo;
  if (!(await tx.quickAttempt.count({ where: { id: attemptId } })))
    throw new ConflictException("Test urinishi topilmadi: rasmni tiklab boʻlmaydi");
  if ((await tx.quickDraftPhoto.count({ where: { attemptId } })) >= MAX_DRAFT_PHOTOS)
    throw new ConflictException(`Urinishda allaqachon ${MAX_DRAFT_PHOTOS} ta rasm bor`);
  await tx.quickDraftPhoto.create({ data: d.photo });
}
