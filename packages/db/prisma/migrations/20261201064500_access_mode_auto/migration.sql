-- T-203: kirish hamma uchun bir xil (BR-A04: qabul, ota-ona tasdig'i, to'lov).
-- Avval qo'lda "Bepul ochiq" (FREE) yoki "Yopiq" (CLOSED) qilinganlar ham AUTO ga o'tadi.
UPDATE "StudentProfile" SET "accessMode" = 'AUTO' WHERE "accessMode" <> 'AUTO';
