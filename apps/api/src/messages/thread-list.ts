import type { Prisma } from "@samarqand/db";
import { STAFF_ROLES, type ThreadFilter, type ThreadPerson, type ThreadRow } from "@samarqand/shared";
import type { PrismaService } from "../prisma/prisma.service";
import { searchWhere } from "../students/admin-students.service";
import { recentActivity } from "./activity";
import { PEOPLE_SELECT, toPerson } from "./people";

const LIMIT = 300;
export const WAITING = { direction: "IN", handledAt: null } satisfies Prisma.DirectMessageWhereInput;

type Last = { text: string; at: Date; direction: "IN" | "OUT"; kind: ThreadRow["lastKind"] };

/** T-380: oxirgi javobi (xodim yoki bot) Telegram'ga yetmaganlar: "Muammolar" va qizil belgi */
export async function failedUsers(prisma: PrismaService): Promise<Set<string>> {
  const last = await prisma.directMessage.findMany({
    where: { direction: "OUT" },
    orderBy: { createdAt: "desc" },
    distinct: ["userId"],
    select: { userId: true, delivered: true },
  });
  return new Set(last.flatMap((m) => (m.delivered ? [] : [m.userId])));
}

/** Har odamning oxirgi yozishmasi (odam yoki xodim) va oxirgi bot xabari */
async function lastMessages(prisma: PrismaService, ids: string[]) {
  const pick = (bot: boolean) =>
    prisma.directMessage.findMany({
      where: { userId: { in: ids }, bot },
      orderBy: { createdAt: "desc" },
      distinct: ["userId"],
    });
  const [human, bots] = await Promise.all([pick(false), pick(true)]);
  const out = new Map<string, Last>();
  for (const m of bots)
    out.set(m.userId, { text: `🤖 ${m.text}`, at: m.createdAt, direction: "OUT", kind: "bot" });
  // Odam yozgani bot xabaridan muhim: botning keyingi eslatmasi savolni yashirmasin
  for (const m of human)
    out.set(m.userId, { text: m.text, at: m.createdAt, direction: m.direction, kind: "text" });
  return out;
}

/** T-383: "Yangi xabar": botga kirgan, bloklanmagan o'quvchi yoki ota-ona (ism, telefon, farzand ismi) */
export async function findPeople(prisma: PrismaService, q: string): Promise<ThreadPerson[]> {
  if (q.trim().length < 2) return [];
  const rows = await prisma.user.findMany({
    where: {
      role: { in: ["STUDENT", "PARENT"] },
      isBlocked: false,
      telegramId: { not: null },
      ...whoMatches(q),
    },
    select: PEOPLE_SELECT,
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  return rows.map(toPerson);
}

/** Ism yoki telefon; ota-ona farzandi ismi bilan ham */
function whoMatches(q?: string): Prisma.UserWhereInput {
  const person = searchWhere(q);
  return q?.trim()
    ? { OR: [person, { children: { some: { status: "APPROVED", student: { user: person } } } }] }
    : {};
}

/**
 * "Xabarlar" ro'yxati (T-359, T-380, T-382): yozishmasi yoki bot xabari bor, yoki so'nggi 14 kunda ilovada
 * faol har bir o'quvchi va ota-ona; javob kutayotganlar birinchi, keyin eng yangisi
 */
export async function threadList(
  prisma: PrismaService,
  filter: ThreadFilter,
  q?: string,
): Promise<ThreadRow[]> {
  const who = whoMatches(q);
  const [groups, activity, failed] = await Promise.all([
    prisma.directMessage.groupBy({
      by: ["userId"],
      where: filter === "waiting" ? WAITING : {},
      _max: { createdAt: true },
      orderBy: { _max: { createdAt: "desc" } },
      take: LIMIT,
    }),
    filter === "all"
      ? recentActivity(prisma)
      : Promise.resolve(new Map<string, { at: Date; label: string }>()),
    failedUsers(prisma),
  ]);
  let ids = [...new Set([...groups.map((g) => g.userId), ...activity.keys()])];
  if (filter === "problems") ids = [...failed];
  const people = await prisma.user.findMany({
    where: { id: { in: ids }, role: { notIn: [...STAFF_ROLES] }, ...who },
    select: PEOPLE_SELECT,
  });
  ids = people.map((p) => p.id);
  const [last, waiting] = await Promise.all([
    lastMessages(prisma, ids),
    prisma.directMessage.groupBy({
      by: ["userId"],
      where: { userId: { in: ids }, ...WAITING },
      _count: { _all: true },
    }),
  ]);
  const count = new Map(waiting.map((w) => [w.userId, w._count._all]));
  return people
    .flatMap((p): ThreadRow[] => {
      const a = activity.get(p.id);
      const m = last.get(p.id);
      const useActivity = a && (!m || a.at > m.at);
      const l: Last | undefined = useActivity
        ? { text: a.label, at: a.at, direction: "IN", kind: "event" }
        : m;
      if (!l) return [];
      return [
        {
          ...toPerson(p),
          lastText: l.text.slice(0, 140),
          lastAt: l.at.toISOString(),
          lastDirection: l.direction,
          lastKind: l.kind,
          waiting: count.get(p.id) ?? 0,
          problem: failed.has(p.id),
        },
      ];
    })
    .sort((a, b) => Number(b.waiting > 0) - Number(a.waiting > 0) || b.lastAt.localeCompare(a.lastAt))
    .slice(0, LIMIT);
}
