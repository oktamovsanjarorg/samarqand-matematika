import type { AttendanceSheet } from "@samarqand/shared";
import { personName, PERSON_SELECT } from "../common/person";
import type { PrismaService } from "../prisma/prisma.service";
import { GROUP_MEMBERS } from "../common/student-where";

const DAY_MS = 86_400_000;
const TASHKENT_MS = 5 * 3_600_000;

/** Tartib: oddiy a'zolar, keyin qo'shilganlar, chiqib ketganlar */
const rank = (r: { left: boolean; later: boolean }) => (r.left ? 2 : r.later ? 1 : 0);

/** "YYYY-MM-DD" → @db.Date qiymati (UTC yarim tun) */
export const dayOf = (date: string) => new Date(`${date}T00:00:00Z`);

/**
 * T-245: kunlik varaq. Hozirgi a'zolar va shu kunga shu guruhda belgisi bor, keyin chiqib ketganlar (left:
 * belgisi tuzatiladi). Shu kundan keyin qo'shilgan a'zo (later) ham ko'rinadi: ustoz eski davomatni qog'ozdan
 * to'ldira olsin, lekin "Qolganlar keldi" uni belgilamaydi. Qo'shilgan vaqti noma'lum (T-245 dan oldin) a'zo oddiy.
 */
export async function loadSheet(prisma: PrismaService, groupId: string, date: string) {
  const dayEnd = new Date(dayOf(date).getTime() + DAY_MS - TASHKENT_MS);
  const [members, marks] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { groupId, ...GROUP_MEMBERS },
      select: { userId: true, groupJoinedAt: true, user: { select: PERSON_SELECT } },
    }),
    prisma.attendance.findMany({
      where: { groupId, date: dayOf(date) },
      select: {
        userId: true,
        status: true,
        homework: true,
        note: true,
        updatedAt: true,
        user: { select: PERSON_SELECT },
      },
    }),
  ]);
  const current = new Set(members.map((s) => s.userId));
  const rows = new Map<string, AttendanceSheet["rows"][number]>();
  for (const s of members)
    rows.set(s.userId, {
      userId: s.userId,
      name: personName(s.user),
      left: false,
      later: !!s.groupJoinedAt && s.groupJoinedAt >= dayEnd,
      updatedAt: null,
      status: null,
      homework: null,
      note: null,
    });
  for (const m of marks)
    rows.set(m.userId, {
      userId: m.userId,
      name: personName(m.user),
      left: !current.has(m.userId),
      later: rows.get(m.userId)?.later ?? false,
      updatedAt: m.updatedAt.toISOString(),
      status: m.status,
      homework: m.homework,
      note: m.note,
    });
  const sorted = [...rows.values()].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return { date, rows: sorted } satisfies AttendanceSheet;
}

/**
 * T-253: mijoz ko'rgan holat eskirganmi. since berilgan belgida joriy updatedAt (yo'q bo'lsa null) undan
 * farq qilsa, demak oraliqda boshqa xodim shu o'quvchini belgilagan yoki o'zgartirgan
 */
export function staleMarks(
  sheet: AttendanceSheet,
  marks: readonly { userId: string; since?: string | null }[],
): boolean {
  const current = new Map(sheet.rows.map((r) => [r.userId, r.updatedAt]));
  return marks.some((m) => m.since !== undefined && (current.get(m.userId) ?? null) !== m.since);
}
