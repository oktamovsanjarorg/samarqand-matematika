import type { Prisma } from "@samarqand/db";

type Tx = Prisma.TransactionClient;

/**
 * T-302: ota-onaning oxirgi ulanishi ajratilsa yoki rad etilsa hisob yana oddiy (o'quvchi) hisobga qaytadi.
 * Aks holda u ota-ona bo'lib qolib ketadi: farzandi yo'q kabinet, o'quvchi sifatida kira olmaydi.
 * Xodimlarga tegilmaydi (faqat PARENT roli o'zgaradi)
 */
export async function demoteOrphanParent(tx: Tx, parentId: string): Promise<void> {
  const left = await tx.parentLink.count({ where: { parentId, status: { not: "REJECTED" } } });
  if (!left) await tx.user.updateMany({ where: { id: parentId, role: "PARENT" }, data: { role: "STUDENT" } });
}

/** T-302: ajratilgan ulanish tiklansa hisob yana ota-ona bo'ladi (shu orada o'quvchi bo'lib qabul qilinmagan bo'lsa) */
export async function restoreParentRole(tx: Tx, parentId: string): Promise<void> {
  await tx.user.updateMany({
    where: { id: parentId, role: "STUDENT", OR: [{ student: null }, { student: { acceptedAt: null } }] },
    data: { role: "PARENT" },
  });
}
