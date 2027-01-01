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
  groupJoinedAt: Date | null;
  discountPct: number | null;
  discountUzs: number | null;
  parentCode: string | null;
};

/** Ko'chirish: foydalanuvchi id lari va ularning profil id lari */
type MoveIds = { fromUser: string; toUser: string; from: string; to: string };

/** Ikki marta bo'lmasligi kerak bo'lgan yozuvlar: Telegram'li o'quvchida bor bo'lsa qo'lda kiritilganinikini tashlaymiz */
async function dropClashes(tx: Tx, ids: MoveIds) {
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
  // "Testga kelmadi" belgisi test bo'yicha noyob
  const told = await tx.offlineAbsence.findMany({
    where: { userId: toUser },
    select: { offlineTestId: true },
  });
  const same = { userId: fromUser, offlineTestId: { in: told.map((a) => a.offlineTestId) } };
  const absences = await tx.offlineAbsence.findMany({ where: same });
  await tx.offlineAbsence.deleteMany({ where: same });
  return { attendance, links, absences };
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
  snap.offlineAbsences.push(...dropped.absences);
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

export type Terms = Omit<Profile, "id" | "fullName" | "parentCode">;

/** T-414 (BR-B12): ustoz bergan "bepul" va chegirma birlashganda yo'qolmaydi; hisobning o'ziniki bo'lsa o'sha qoladi */
export function termsOf(from: Terms, to: Terms) {
  const own = to.discountPct !== null || to.discountUzs !== null;
  const { discountPct, discountUzs } = own ? to : from;
  const discount = { discountPct, discountUzs };
  if (!to.acceptedAt)
    return {
      ...discount,
      acceptedAt: from.acceptedAt,
      acceptedById: from.acceptedById,
      accessMode: from.accessMode,
    };
  return from.accessMode === "FREE" && to.accessMode === "AUTO"
    ? { ...discount, accessMode: from.accessMode }
    : discount;
}

/**
 * T-414 (BR-B13): guruhga qo'shilgan kunni baza trigger'i "hozir" qilib yozadi. Kalendar oyda birinchi to'lov shu
 * kundan hisoblanadi, shuning uchun qo'lda yozuvdagi asl kun alohida so'rov bilan qaytariladi (null: juda eski).
 */
async function keepJoined(tx: Tx, id: string, from: Terms, to: Terms) {
  if (!from.groupId) return;
  const both = [from.groupJoinedAt, to.groupJoinedAt];
  const first = both.some((d) => !d) ? null : new Date(Math.min(...both.map(Number)));
  const groupJoinedAt = from.groupId === to.groupId ? first : from.groupJoinedAt;
  await tx.studentProfile.update({ where: { id }, data: { groupJoinedAt } });
}

/** Davomat, offline natijalar, obuna, to'lov va ota-onalar boshqa hisobga; to'qnashib o'chganlari qaytadi */
export async function moveHistory(tx: Tx, ids: MoveIds): Promise<Dropped> {
  const { fromUser, toUser, from, to } = ids;
  const dropped = await dropClashes(tx, ids);
  await stackSubscriptions(tx, fromUser, toUser);
  const move = { where: { userId: fromUser }, data: { userId: toUser } };
  await tx.attendance.updateMany(move);
  await tx.offlineResult.updateMany(move);
  await tx.offlineAbsence.updateMany(move);
  await tx.subscription.updateMany(move);
  await tx.payment.updateMany(move);
  await tx.paymentFollowUp.updateMany(move);
  await tx.parentLink.updateMany({ where: { studentId: from }, data: { studentId: to } });
  return dropped;
}

/**
 * Qo'lda kiritilgan o'quvchini (Telegram'siz) Telegram'li hisobga ko'chiradi (T-186): ustoz yozgan ism,
 * qabul, guruh va kirish rejimi; davomat, offline natijalar, obuna, to'lov va ota-onalar. Keyin
 * qo'lda kiritilgan yozuv o'chiriladi. Telegram'li hisob allaqachon qabul qilingan bo'lsa, uning
 * qabul va kirish rejimi saqlanadi ("bepul" bundan mustasno: `termsOf`).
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
  const dropped = await moveHistory(tx, { fromUser, toUser, from: from.id, to: to.id });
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
      ...termsOf(from, to),
    },
  });
  await keepJoined(tx, to.id, from, to);
  await archiveManual(tx, ids, dropped);
  await tx.user.delete({ where: { id: fromUser } });
}
