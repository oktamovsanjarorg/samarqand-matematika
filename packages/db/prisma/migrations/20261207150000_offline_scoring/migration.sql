-- T-310: offline test tahlil turi (eski testlar Rasch bilan hisoblangan)
ALTER TABLE "OfflineTest" ADD COLUMN "scoring" TEXT NOT NULL DEFAULT 'RASCH';
