import { effectivePermissions } from "@samarqand/shared";
import type { PrismaService } from "../prisma/prisma.service";

/** Bot tugmasini bosgan faol ustoz yoki "O'quvchilar" huquqi bor yordamchi (T-198); boshqa har kim null */
export async function staffIdOf(prisma: PrismaService, telegramId: number): Promise<string | null> {
  const u = await prisma.user.findUnique({
    where: { telegramId: BigInt(telegramId) },
    select: { id: true, role: true, isBlocked: true, permissions: true },
  });
  if (!u || u.isBlocked) return null;
  return effectivePermissions(u.role, u.permissions).includes("STUDENTS") ? u.id : null;
}
