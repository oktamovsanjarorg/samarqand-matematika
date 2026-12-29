-- Ball formulasi versiyasi (BR-M05). Mavjud yozuvlar eski formulada (1) qoladi, hali yopilmagan mock'lar yangisiga o'tadi.
ALTER TABLE "MockTest" ADD COLUMN "formula" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "OfflineTest" ADD COLUMN "formula" INTEGER NOT NULL DEFAULT 1;
UPDATE "MockTest" SET "formula" = 2 WHERE "closedAt" IS NULL;
