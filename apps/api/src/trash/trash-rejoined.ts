import { moveHistory, termsOf } from "../students/student-link";
import type { Tx } from "./trash-guard";
import { restoreStudent, type StudentTrash } from "./trash-student";

interface Move {
  fromUser: string;
  toUser: string;
}

/** Testda ikkala hisobning natijasi bo'lsa hozirgisi qoladi: eskisi ismsiz turadi, biriktirsa bo'ladi */
async function freeOfflineClashes(tx: Tx, { fromUser, toUser }: Move): Promise<void> {
  const own = await tx.offlineResult.findMany({ where: { userId: toUser }, select: { offlineTestId: true } });
  await tx.offlineResult.updateMany({
    where: { userId: fromUser, offlineTestId: { in: own.map((r) => r.offlineTestId) } },
    data: { userId: null },
  });
}

/** Urinishlar, AI suhbatlar va yozishma; bir testni ikkalasi ishlagan bo'lsa hozirgi hisobniki qoladi */
async function moveActivity(tx: Tx, { fromUser, toUser }: Move): Promise<void> {
  const mine = { where: { userId: toUser } };
  const [weekly, mocks, quick, got] = await Promise.all([
    tx.weeklyAttempt.findMany({ ...mine, select: { weeklyTestId: true } }),
    tx.mockAttempt.findMany({ ...mine, select: { mockTestId: true } }),
    tx.quickAttempt.findMany({ ...mine, select: { testId: true } }),
    tx.broadcastDelivery.findMany({ ...mine, select: { broadcastId: true } }),
  ]);
  const data = { userId: toUser };
  const old = { userId: fromUser };
  await tx.weeklyAttempt.updateMany({
    where: { ...old, weeklyTestId: { notIn: weekly.map((a) => a.weeklyTestId) } },
    data,
  });
  await tx.mockAttempt.updateMany({
    where: { ...old, mockTestId: { notIn: mocks.map((a) => a.mockTestId) } },
    data,
  });
  await tx.quickAttempt.updateMany({
    where: { ...old, testId: { notIn: quick.map((a) => a.testId) } },
    data,
  });
  await tx.broadcastDelivery.updateMany({
    where: { ...old, broadcastId: { notIn: got.map((b) => b.broadcastId) } },
    data,
  });
  await tx.topicAttempt.updateMany({ where: old, data });
  await tx.tutorChat.updateMany({ where: old, data });
  await tx.directMessage.updateMany({ where: old, data });
}

/** O'zi ota-ona yoki xodim bo'lgan davridagi yozuvlar: farzandlari va ish haqi */
async function moveExtras(tx: Tx, { fromUser, toUser }: Move): Promise<void> {
  const [links, paid] = await Promise.all([
    tx.parentLink.findMany({ where: { parentId: toUser }, select: { studentId: true } }),
    tx.staffSalary.findMany({ where: { staffId: toUser }, select: { month: true } }),
  ]);
  await tx.parentLink.updateMany({
    where: { parentId: fromUser, studentId: { notIn: links.map((l) => l.studentId) } },
    data: { parentId: toUser },
  });
  await tx.staffSalary.updateMany({
    where: { staffId: fromUser, month: { notIn: paid.map((s) => s.month) } },
    data: { staffId: toUser },
  });
}

const profileOf = (tx: Tx, userId: string) =>
  tx.studentProfile.upsert({ where: { userId }, update: {}, create: { userId } });
type Profile = Awaited<ReturnType<typeof profileOf>>;

/** Guruhga qo'shilgan kun (BR-B13): bir guruhda avvalrog'i, faqat eskisida guruh bo'lsa o'sha kun */
function joinedAt(from: Profile, to: Profile): Date | null {
  if (!to.groupId) return from.groupJoinedAt;
  if (to.groupId !== from.groupId) return to.groupJoinedAt;
  if (!from.groupJoinedAt || !to.groupJoinedAt) return null;
  return from.groupJoinedAt < to.groupJoinedAt ? from.groupJoinedAt : to.groupJoinedAt;
}

/** Hozirgi hisobdagi guruh, ism va qaror ustun: ustoz ularni o'chirgandan keyin belgilagan */
async function mergeProfile(tx: Tx, from: Profile, to: Profile): Promise<void> {
  // parentCode noyob: avval eskisidan olib tashlanadi
  await tx.studentProfile.update({ where: { id: from.id }, data: { parentCode: null } });
  const groupId = to.groupId ?? from.groupId;
  await tx.studentProfile.update({
    where: { id: to.id },
    data: {
      fullName: to.acceptedAt ? (to.fullName ?? from.fullName) : (from.fullName ?? to.fullName),
      groupId,
      parentCode: to.parentCode ?? from.parentCode,
      parentPhones: [...new Set([...to.parentPhones, ...from.parentPhones])],
      ...termsOf(from, to),
    },
  });
  // Baza trigger'i guruh o'zgarganda kunni "hozir" qiladi, asl kun alohida so'rov bilan
  if (groupId)
    await tx.studentProfile.update({ where: { id: to.id }, data: { groupJoinedAt: joinedAt(from, to) } });
}

/**
 * O'quvchini tiklash (T-419, BR-S08). Shu orada botga qayta kirgan bo'lsa eski tarixi hozirgi hisobiga
 * qo'shiladi: avval Telegram'siz tiklanadi, hammasi ko'chiriladi, bo'sh qolgan eski yozuv olinadi.
 * To'qnashib ko'chmagan qatorlar arxivdagi nusxada turadi. Ota-ona yoki xodim bo'lib qaytgan odamning
 * o'quvchilik yozuvi unga qo'shilmaydi: alohida, Telegram'siz tiklanadi.
 */
export async function restoreRejoined(tx: Tx, d: StudentTrash): Promise<void> {
  const now = d.telegramId
    ? await tx.user.findUnique({
        where: { telegramId: BigInt(d.telegramId) },
        select: { id: true, role: true, phone: true },
      })
    : null;
  if (!now) return restoreStudent(tx, d);
  await restoreStudent(tx, { ...d, telegramId: null });
  if (now.role !== "STUDENT") return;
  const ids = { fromUser: d.id, toUser: now.id };
  const [from, to] = [await profileOf(tx, d.id), await profileOf(tx, now.id)];
  await freeOfflineClashes(tx, ids);
  await moveHistory(tx, { ...ids, from: from.id, to: to.id });
  await moveActivity(tx, ids);
  await moveExtras(tx, ids);
  await mergeProfile(tx, from, to);
  if (!now.phone && d.phone) await tx.user.update({ where: { id: now.id }, data: { phone: d.phone } });
  await tx.user.delete({ where: { id: d.id } });
}
