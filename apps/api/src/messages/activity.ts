import { formatSum, type MessageView } from "@samarqand/shared";
import type { PrismaService } from "../prisma/prisma.service";

/**
 * T-382 (ona tili loyihasidagi chat-activity kabi): o'quvchi yoki ota-ona ilovada nima qilgani bazadagi
 * tarixdan, Telegram "xizmat xabarlari" kabi. Hech narsa yozilmaydi: faqat o'qiladi
 */
const TAKE = 30;
const DAY = 86_400_000;

const ev = (id: string, at: Date, text: string, problem = false): MessageView => ({
  id: `ev:${id}`,
  direction: "IN",
  text,
  author: null,
  delivered: true,
  createdAt: at.toISOString(),
  kind: "event",
  problem,
});
const quote = (s: string, n = 60) => `«${s.length > n ? `${s.slice(0, n)}…` : s}»`;
const done = { submittedAt: { not: null } } as const;
const recent = { orderBy: { submittedAt: "desc" }, take: TAKE } as const;

async function tests(prisma: PrismaService, userId: string): Promise<MessageView[]> {
  const where = { userId, ...done };
  const [topic, weekly, mock, quick] = await Promise.all([
    prisma.topicAttempt.findMany({
      where,
      ...recent,
      select: { id: true, submittedAt: true, correct: true, topic: { select: { title: true } } },
    }),
    prisma.weeklyAttempt.findMany({
      where,
      ...recent,
      select: { id: true, submittedAt: true, score: true, weeklyTest: { select: { title: true } } },
    }),
    prisma.mockAttempt.findMany({
      where,
      ...recent,
      select: { id: true, submittedAt: true, mockTest: { select: { title: true } } },
    }),
    prisma.quickAttempt.findMany({
      where,
      ...recent,
      select: { id: true, submittedAt: true, correct: true, test: { select: { title: true } } },
    }),
  ]);
  const at = (d: Date | null) => d ?? new Date(0);
  return [
    ...topic.map((a) =>
      ev(
        `t:${a.id}`,
        at(a.submittedAt),
        `🧪 Mavzu testi: ${quote(a.topic.title)}, ${a.correct ?? 0} ta toʻgʻri`,
      ),
    ),
    ...weekly.map((a) =>
      ev(
        `w:${a.id}`,
        at(a.submittedAt),
        `📅 Haftalik test: ${quote(a.weeklyTest.title)}${a.score === null ? "" : `, ${a.score} ball`}`,
      ),
    ),
    ...mock.map((a) =>
      ev(`m:${a.id}`, at(a.submittedAt), `🎯 Mock imtihon topshirdi: ${quote(a.mockTest.title)}`),
    ),
    ...quick.map((a) =>
      ev(`q:${a.id}`, at(a.submittedAt), `⚡ Tezkor test: ${quote(a.test.title)}, ${a.correct} ta toʻgʻri`),
    ),
  ];
}

async function money(prisma: PrismaService, userId: string): Promise<MessageView[]> {
  const pays = await prisma.payment.findMany({
    where: { userId, method: "CARD" },
    orderBy: { createdAt: "desc" },
    take: TAKE,
    select: { id: true, amountUzs: true, status: true, createdAt: true, reviewedAt: true, reviewNote: true },
  });
  return pays.flatMap((p) => [
    ev(`p:${p.id}`, p.createdAt, `💳 Toʻlov cheki yubordi: ${formatSum(p.amountUzs)} soʻm`),
    ...(p.reviewedAt && p.status === "APPROVED"
      ? [ev(`pa:${p.id}`, p.reviewedAt, "✅ Chek tasdiqlandi")]
      : []),
    ...(p.reviewedAt && p.status === "REJECTED"
      ? [ev(`pr:${p.id}`, p.reviewedAt, `❌ Chek rad etildi${p.reviewNote ? `: ${p.reviewNote}` : ""}`, true)]
      : []),
  ]);
}

async function account(prisma: PrismaService, userId: string): Promise<MessageView[]> {
  const [u, asParent, asChild] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true, telegramId: true } }),
    prisma.parentLink.findMany({
      where: { parentId: userId },
      select: { id: true, status: true, createdAt: true, reviewedAt: true },
    }),
    prisma.parentLink.findMany({
      where: { student: { userId }, status: "APPROVED" },
      select: { id: true, reviewedAt: true, createdAt: true },
    }),
  ]);
  return [
    ...(u?.telegramId ? [ev("join", u.createdAt, "👋 Botga kirdi")] : []),
    ...asParent.flatMap((l) => [
      ev(`pl:${l.id}`, l.createdAt, "👨‍👩‍👦 Farzand havolasi orqali ota-ona boʻlib ulandi"),
      ...(l.reviewedAt && l.status === "REJECTED"
        ? [ev(`plr:${l.id}`, l.reviewedAt, "❌ Ota-ona soʻrovi rad etildi", true)]
        : []),
    ]),
    ...asChild.map((l) => ev(`pc:${l.id}`, l.reviewedAt ?? l.createdAt, "👨‍👩‍👦 Ota-onasi ulandi")),
  ];
}

/** Bitta odamning ilovadagi ishlari (eskisi birinchi) */
export async function activityFor(prisma: PrismaService, userId: string): Promise<MessageView[]> {
  const parts = await Promise.all([tests(prisma, userId), money(prisma, userId), account(prisma, userId)]);
  return parts.flat().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Ro'yxat uchun: so'nggi kunlarda ilovada test ishlagan yoki chek yuborganlar (userId → oxirgi payt va turi) */
export async function recentActivity(prisma: PrismaService, days = 14) {
  const since = new Date(Date.now() - days * DAY);
  const where = { submittedAt: { gte: since } };
  const max = { submittedAt: true } as const;
  const [topic, weekly, mock, quick, pays] = await Promise.all([
    prisma.topicAttempt.groupBy({ by: ["userId"], where, _max: max }),
    prisma.weeklyAttempt.groupBy({ by: ["userId"], where, _max: max }),
    prisma.mockAttempt.groupBy({ by: ["userId"], where, _max: max }),
    prisma.quickAttempt.groupBy({ by: ["userId"], where, _max: max }),
    prisma.payment.groupBy({
      by: ["userId"],
      where: { method: "CARD", createdAt: { gte: since } },
      _max: { createdAt: true },
    }),
  ]);
  const out = new Map<string, { at: Date; label: string }>();
  const add = (userId: string, at: Date | null, label: string) => {
    const cur = out.get(userId);
    if (at && (!cur || at > cur.at)) out.set(userId, { at, label });
  };
  for (const r of [...topic, ...weekly, ...mock, ...quick])
    add(r.userId, r._max?.submittedAt ?? null, "🧪 Test ishladi");
  for (const r of pays) add(r.userId, r._max?.createdAt ?? null, "💳 Toʻlov cheki yubordi");
  return out;
}
