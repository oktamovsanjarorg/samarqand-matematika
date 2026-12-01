-- T-210: naqd to'lov (BR-B09). Avvalgi barcha to'lovlar chek orqali bo'lgan, shuning uchun CARD
CREATE TYPE "PaymentMethod" AS ENUM ('CARD', 'CASH');

ALTER TABLE "Payment" ADD COLUMN "method" "PaymentMethod" NOT NULL DEFAULT 'CARD';
