import type { Prisma } from "@samarqand/db";
import { revokeShiftMs } from "../billing/period";
import { trashRecord } from "../trash/trash-people";
import { studentSnapshot } from "../trash/trash-student";

type Tx = Prisma.TransactionClient;
type Profile = {
  id: string;
  fullName: string | null;
  accessMode: "AUTO" | "FREE" | "CLOSED";
  acceptedAt: Date | null;
  acceptedById: string | null;
  groupId: string | null;
  parentCode: string | null;
};

/** Ikki marta bo'lmasligi kerak bo'lgan yozuvlar: Telegram'li o'quvchida bor bo'lsa qo'lda kiritilganinikini tashlaymiz */
async function dropClashes(tx: Tx, ids: { fromUser: string; toUser: string; from: string; to: string }) {
  const { fromUser, toUser, from, to } = ids;
  // T-245: davomat guruh va kun bo'yicha noyob
  const marks = await tx.attendance.findMany({
    where: { userId: toUser },
    select: { groupId: true, date: true },
  });
  const sameDay = { userId: fromUser, OR: marks };
  const attendance = marks.length ? await tx.attendance.findMany({ where: sameDay }) : [];
  if (marks.length) await tx.attendance.deleteMany({ where: sameDay });
  const parents = await tx.parentLink.findMany({ where: { studentId: to }, select: { parentId: true } });
  const twice = { studentId: from, parentId: { in: parents.map((p) => p.parentId) } };
  const links = await tx.parentLink.findMany({ where: twice });
  await tx.parentLink.deleteMany({ where: twice });
  return { attendance, links };
}

type Dropped = Awaited<ReturnType<typeof dropClashes>>;

/**
 * T-412: birlashtirishda o'chadigan qo'lda yozuv (ko'chmay qolganlari bilan) axlat qutisiga "o'quvchi"
 * bo'lib tushadi: tiklansa alohida yozuv qaytadi, ko'chgan ma'lumot birlashgan hisobda qoladi.
 */
async function archiveManual(tx: Tx, ids: { actorId: string; fromUser: string }, dropped: Dropped) {
  const snap = await studentSnapshot(tx, ids.fromUser);
  if (!snap?.student) return;
  snap.attendance.push(...dropped.attendance);
  snap.student.parents.push(...dropped.links);
  const title = `${snap.student.fullName ?? snap.firstName} (birlashtirilgan)`;
  const entry = { entity: "Student" as const, entityId: ids.fromUser, title, data: snap };
  await trashRecord(tx, { actorId: ids.actorId, ...entry });
}

/**
 * T-390 (BR-B03 "kun yo'qolmaydi"): ikki hisobning to'langan davrlari ustma-ust tushmasin. Telegram'li
 * hisobda faol obuna bo'lsa, qo'lda kiritilganning hali ishlatilmagan kunlari uning oxiridan keyin davom
 * etadi (30 + 30 = 60 kun, 30 emas). Ko'chirishdan oldin, tranzaksiya ichida chaqiriladi.
 */
async function stackSubscriptions(tx: Tx, fromUser: string, toUser: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`subscription:${toUser}`}))`;
  const now = new Date();
  const last = await tx.subscription.findFirst({
    where: { userId: toUser },
    orderBy: { endsAt: "desc" },
    select: { endsAt: true },
  });
  let cursor = last?.endsAt ?? now;
  if (cursor <= now) return;
  const subs = await tx.subscription.findMany({
    where: { userId: fromUser, endsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
    select: { id: true, startsAt: true, endsAt: true },
  });
  for (const s of subs) {
    if (s.startsAt >= cursor) {
      cursor = s.endsAt;
      continue;
    }
    const endsAt = new Date(cursor.getTime() + revokeShiftMs(now, s.startsAt, s.endsAt));
    await tx.subscription.update({
      where: { id: s.id },
      data: { startsAt: cursor, endsAt, reminderStage: 0 },
    });
    cursor = endsAt;
  }
}

/**
 * Qo'lda kiritilgan o'quvchini (Telegram'siz) Telegram'li hisobga ko'chiradi (T-186): ustoz yozgan ism,
 * qabul, guruh va kirish rejimi; davomat, offline natijalar, obuna, to'lov va ota-onalar. Keyin
 * qo'lda kiritilgan yozuv o'chiriladi. Telegram'li hisob allaqachon qabul qilingan bo'lsa, uning
 * qabul va kirish rejimi saqlanadi.
 */
export async function mergeManualInto(
  tx: Tx,
  ids: { actorId: string; fromUser: string; toUser: string },
  from: Profile,
) {
  const { fromUser, toUser } = ids;
  const to = await tx.studentProfile.upsert({
    where: { userId: toUser },
    update: {},
    create: { userId: toUser },
  });
  const dropped = await dropClashes(tx, { fromUser, toUser, from: from.id, to: to.id });
  await stackSubscriptions(tx, fromUser, toUser);
  const move = { where: { userId: fromUser }, data: { userId: toUser } };
  await tx.attendance.updateMany(move);
  await tx.offlineResult.updateMany(move);
  await tx.subscription.updateMany(move);
  await tx.payment.updateMany(move);
  await tx.paymentFollowUp.updateMany(move);
  await tx.parentLink.updateMany({ where: { studentId: from.id }, data: { studentId: to.id } });
  // parentCode noyob: avval qo'lda kiritilgandan olib tashlanadi
  const old = await tx.studentProfile.update({
    where: { id: from.id },
    data: { parentCode: null },
    select: { parentPhones: true },
  });
  await tx.studentProfile.update({
    where: { id: to.id },
    data: {
      fullName: from.fullName ?? to.fullName,
      groupId: from.groupId ?? to.groupId,
      parentCode: to.parentCode ?? from.parentCode,
      // T-224: ustoz yozgan ota-ona raqamlari ham ko'chadi
      parentPhones: [...new Set([...to.parentPhones, ...old.parentPhones])],
      announcedAt: new Date(),
      ...(to.acceptedAt
        ? {}
        : { acceptedAt: from.acceptedAt, acceptedById: from.acceptedById, accessMode: from.accessMode }),
    },
  });
  await archiveManual(tx, ids, dropped);
  await tx.user.delete({ where: { id: fromUser } });
}
