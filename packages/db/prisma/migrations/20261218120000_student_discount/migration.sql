-- T-398: o'quvchining shaxsiy chegirmasi (foiz yoki summa), guruh oylik narxidan. Ikkalasi ham bo'sh: chegirma yo'q
ALTER TABLE "StudentProfile" ADD COLUMN "discountPct" INTEGER,
ADD COLUMN "discountUzs" INTEGER;
