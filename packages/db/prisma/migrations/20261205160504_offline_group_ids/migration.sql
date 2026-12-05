-- AlterTable
ALTER TABLE "OfflineTest" ADD COLUMN     "groupIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- T-284: mavjud testlarning guruhi ro'yxatga o'tadi
UPDATE "OfflineTest" SET "groupIds" = ARRAY["groupId"] WHERE "groupId" IS NOT NULL;
