import type { Prisma } from "@samarqand/db";
import type { ArchiveReason, StudentArchive, StudentFilter } from "@samarqand/shared";

/** T-406 (BR-S14): arxivdagilar faqat arxiv filtrida va qidiruvda chiqadi */
export const hideArchived = (filter: StudentFilter, q?: string): Prisma.UserWhereInput =>
  filter === "archived" || q?.trim() ? {} : { NOT: { student: { is: { archivedAt: { not: null } } } } };

interface ArchivedProfile {
  archivedAt: Date | null;
  archiveReason: ArchiveReason | null;
  archivedGroup: { name: string } | null;
}

export const archiveOf = (p: ArchivedProfile | null): StudentArchive | null =>
  p?.archivedAt
    ? {
        at: p.archivedAt.toISOString(),
        reason: p.archiveReason ?? "OTHER",
        groupName: p.archivedGroup?.name ?? null,
      }
    : null;
