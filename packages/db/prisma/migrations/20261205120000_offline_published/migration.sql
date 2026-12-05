-- AlterTable
ALTER TABLE "OfflineTest" ADD COLUMN     "publishedAt" TIMESTAMPTZ;

-- T-264: xabari yuborilgan testlar o'quvchilarga ochiq qoladi, qolganlari ustoz "E'lon qilish"ni bosguncha yopiq
UPDATE "OfflineTest" SET "publishedAt" = "notifiedAt" WHERE "notifiedAt" IS NOT NULL;
