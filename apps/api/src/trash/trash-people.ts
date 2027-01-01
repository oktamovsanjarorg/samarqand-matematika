import { ConflictException } from "@nestjs/common";
import { Prisma } from "@samarqand/db";
import type { TrashEntity } from "@samarqand/shared";
import { restoreParentRole } from "../parents/parent-role";
import type { PrismaService } from "../prisma/prisma.service";
import { needFirst } from "./trash-guard";

type Tx = Prisma.TransactionClient;
type Row = Record<string, unknown>;

/** Axlat qutisiga yozuv: o'chirish bilan bitta tranzaksiyada (T-099, T-260) */
export function trashRecord(
  tx: Tx | PrismaService,
  input: {
    /** null: tizimning o'zi (yuborilmay qolgan rejali e'lon, T-424) */
    actorId: string | null;
    entity: TrashEntity;
    entityId: string;
    title: string;
    parentId?: string | null;
    data: unknown;
  },
) {
  return tx.trashItem.create({
    data: {
      entity: input.entity,
      entityId: input.entityId,
      title: input.title.slice(0, 160),
      parentId: input.parentId ?? null,
      data: JSON.parse(JSON.stringify(input.data)) as Prisma.InputJsonObject,
      deletedById: input.actorId,
    },
  });
}

/** Offline test natijalari bilan birga: tiklashda hammasi qaytadi (T-260) */
export interface OfflineTrash {
  test: Row;
  results: Row[];
  /** T-283 "kelmadi" xabarlari; T-412 dan oldingi nusxalarda yo'q */
  absences?: Row[];
}

/** Bog'langan yozuv o'chgan bo'lsa (guruh, o'quvchi, xodim) bog'lanish uziladi, natijaning o'zi qoladi */
async function existing(tx: Tx, model: "group" | "user", ids: unknown[]): Promise<Set<string>> {
  const list = [...new Set(ids.filter((x): x is string => typeof x === "string"))];
  if (!list.length) return new Set();
  const where = { where: { id: { in: list } }, select: { id: true } };
  const rows = model === "group" ? await tx.group.findMany(where) : await tx.user.findMany(where);
  return new Set(rows.map((r) => r.id));
}

export async function restoreOfflineTest(tx: Tx, data: OfflineTrash): Promise<void> {
  const absences = (data.absences ?? []) as unknown as Prisma.OfflineAbsenceCreateManyInput[];
  await needFirst(tx, [
    data.test.groupId as string | null,
    ...data.results.map((r) => r.userId as string | null),
    ...absences.map((a) => a.userId),
  ]);
  const groups = await existing(tx, "group", [data.test.groupId]);
  const users = await existing(tx, "user", [data.test.createdById, ...data.results.map((r) => r.userId)]);
  const keep = (set: Set<string>, v: unknown) => (typeof v === "string" && set.has(v) ? v : null);
  const test = data.test as unknown as Prisma.OfflineTestUncheckedCreateInput;
  await tx.offlineTest.create({
    data: { ...test, groupId: keep(groups, test.groupId), createdById: keep(users, test.createdById) },
  });
  const results = data.results as unknown as Prisma.OfflineResultCreateManyInput[];
  await tx.offlineResult.createMany({ data: results.map((r) => ({ ...r, userId: keep(users, r.userId) })) });
  const there = await existing(
    tx,
    "user",
    absences.map((a) => a.userId),
  );
  await tx.offlineAbsence.createMany({ data: absences.filter((a) => there.has(a.userId)) });
}

/**
 * Ajratilgan ota-onani qaytarish (T-260). Shu orada ota-ona qayta so'rov yuborgan yoki ulangan bo'lsa
 * ustidan yozilmaydi: 409. Ota-ona yoki o'quvchi butunlay o'chgan bo'lsa ham 409.
 */
export async function restoreParentLink(tx: Tx, data: Row): Promise<void> {
  const link = data as unknown as Prisma.ParentLinkUncheckedCreateInput;
  const [parent, student, again] = await Promise.all([
    tx.user.count({ where: { id: link.parentId } }),
    tx.studentProfile.count({ where: { id: link.studentId } }),
    tx.parentLink.count({ where: { parentId: link.parentId, studentId: link.studentId } }),
  ]);
  if (!parent || !student) throw new ConflictException("Ota-ona yoki oʻquvchi oʻchirilgan: tiklab boʻlmaydi");
  if (again)
    throw new ConflictException("Bu ota-ona qayta soʻrov yuborgan: uni «Ota-onalar» boʻlimida koʻring");
  const reviewers = await existing(tx, "user", [link.reviewedById]);
  const reviewedById =
    typeof link.reviewedById === "string" && reviewers.has(link.reviewedById) ? link.reviewedById : null;
  await tx.parentLink.create({ data: { ...link, reviewedById } });
  await restoreParentRole(tx, link.parentId);
}
