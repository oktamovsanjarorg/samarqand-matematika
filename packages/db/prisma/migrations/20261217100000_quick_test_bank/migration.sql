-- T-343: savollar bankidan tez test: savol matni va variantlar nusxasi (javob kalitda, bu yerda yo'q)
ALTER TABLE "QuickTest" ADD COLUMN "bank" JSONB NOT NULL DEFAULT '[]';
