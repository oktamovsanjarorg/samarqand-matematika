-- AlterTable
ALTER TABLE "StudentProfile" ADD COLUMN     "matchDeclinedAt" TIMESTAMPTZ,
ADD COLUMN     "parentPhones" TEXT[] DEFAULT ARRAY[]::TEXT[];
