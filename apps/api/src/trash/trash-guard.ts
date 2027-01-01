import { ConflictException } from "@nestjs/common";
import { Prisma } from "@samarqand/db";
import { TRASH_LABELS, type TrashEntity } from "@samarqand/shared";

export type Tx = Prisma.TransactionClient;
type Id = string | null | undefined;

/** Boshqa yozuvlar bog'lanadigan turlar: axlat qutisida turgan bo'lsa avval shular tiklanadi */
const BLOCKERS: TrashEntity[] = [
  "Student",
  "Group",
  "Topic",
  "Question",
  "QuickTest",
  "WeeklyTest",
  "MockTest",
  "OfflineTest",
];

/** Botga qayta kirgan o'quvchi tiklansa hozirgi hisobiga qo'shiladi (T-419), eski id qaytmaydi: boshqa tiklashni to'smaydi */
async function rejoined(tx: Tx, data: Prisma.JsonValue): Promise<boolean> {
  const tg = (data as { telegramId?: string | null } | null)?.telegramId;
  return !!tg && (await tx.user.count({ where: { telegramId: BigInt(tg) } })) > 0;
}

export const uniq = (list: Id[]) => [...new Set(list.filter((x): x is string => !!x))];

/**
 * T-412: tiklanayotgan yozuvga kerakli narsa o'zi axlat qutisida bo'lsa 409: aks holda bog'liq qatorlar
 * tiklanmay qolardi. Aylanma bog'liqlik bo'lmaydi: keyin o'chirilgan nusxada oldin o'chgani yo'q.
 */
export async function needFirst(tx: Tx, ids: Id[]): Promise<void> {
  const list = uniq(ids);
  if (!list.length) return;
  const items = await tx.trashItem.findMany({
    where: { entityId: { in: list }, entity: { in: BLOCKERS } },
    orderBy: { deletedAt: "desc" },
    select: { entity: true, title: true, data: true },
  });
  for (const i of items) {
    if (i.entity === "Student" && (await rejoined(tx, i.data))) continue;
    const label = TRASH_LABELS[i.entity as TrashEntity].toLowerCase();
    throw new ConflictException(`Avval ${label}ni tiklang: «${i.title}»`);
  }
}

type Model =
  "user" | "group" | "topic" | "question" | "plan" | "weeklyTest" | "mockTest" | "offlineTest" | "quickTest";

/** Shu orada o'chib ketmagan yozuvlar (tiklashda bog'lanish tekshiriladi) */
export async function alive(tx: Tx, model: Model, list: Id[]): Promise<Set<string>> {
  const ids = uniq(list);
  if (!ids.length) return new Set();
  const q = { where: { id: { in: ids } }, select: { id: true } };
  const find: Record<Model, () => Promise<{ id: string }[]>> = {
    user: () => tx.user.findMany(q),
    group: () => tx.group.findMany(q),
    topic: () => tx.topic.findMany(q),
    question: () => tx.question.findMany(q),
    plan: () => tx.plan.findMany(q),
    weeklyTest: () => tx.weeklyTest.findMany(q),
    mockTest: () => tx.mockTest.findMany(q),
    offlineTest: () => tx.offlineTest.findMany(q),
    quickTest: () => tx.quickTest.findMany(q),
  };
  return new Set((await find[model]()).map((r) => r.id));
}

export const keep = (set: Set<string>, v: Id) => (v && set.has(v) ? v : null);
/** Json ustunidagi null DbNull bilan yoziladi */
export const json = (v: unknown) =>
  v === null || v === undefined ? Prisma.DbNull : (v as Prisma.InputJsonValue);
