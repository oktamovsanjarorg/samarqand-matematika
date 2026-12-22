-- T-406 (BR-S14): uzoq qarzdorni ustoz ko'rib chiqishi va arxiv. Faqat qo'shiladi, mavjud qatorlar o'zgarmaydi
CREATE TYPE "ArchiveReason" AS ENUM ('FINISHED', 'LEFT', 'OTHER');

ALTER TYPE "FollowUpKind" ADD VALUE 'STUDYING';

ALTER TABLE "StudentProfile" ADD COLUMN     "archivedAt" TIMESTAMPTZ,
ADD COLUMN     "archiveReason" "ArchiveReason",
ADD COLUMN     "archivedGroupId" TEXT,
ADD COLUMN     "archivedJoinedAt" TIMESTAMPTZ;

ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_archivedGroupId_fkey" FOREIGN KEY ("archivedGroupId") REFERENCES "Group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Guruhga qo'shilgan o'quvchi arxivda qolmaydi: qaysi kod qo'shsa ham (guruh sahifasi, qabul, birlashtirish, tiklash)
CREATE OR REPLACE FUNCTION student_group_joined() RETURNS trigger AS $$
BEGIN
  IF NEW."groupId" IS NULL THEN
    NEW."groupJoinedAt" := NULL;
  ELSE
    NEW."archivedAt" := NULL;
    NEW."archiveReason" := NULL;
    NEW."archivedGroupId" := NULL;
    NEW."archivedJoinedAt" := NULL;
    IF TG_OP = 'INSERT' OR NEW."groupId" IS DISTINCT FROM OLD."groupId" THEN
      NEW."groupJoinedAt" := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
