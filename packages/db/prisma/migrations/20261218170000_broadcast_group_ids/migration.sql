-- t1218: e'lon bir nechta guruhga; eski yozuvlar groupId dan to'ldiriladi
ALTER TABLE "BroadcastPlan" ADD COLUMN "groupIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Broadcast" ADD COLUMN "groupIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
UPDATE "BroadcastPlan" SET "groupIds" = ARRAY["groupId"] WHERE "groupId" IS NOT NULL;
UPDATE "Broadcast" SET "groupIds" = ARRAY["groupId"] WHERE "groupId" IS NOT NULL;
