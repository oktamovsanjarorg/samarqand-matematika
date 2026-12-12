-- T-382: bot nomidan avtomatik ketgan xabar (davomat, to'lov eslatmasi...) suhbatda "Bot" bo'lib ko'rinadi
ALTER TABLE "DirectMessage" ADD COLUMN "bot" BOOLEAN NOT NULL DEFAULT false;
