-- T-223: "Sababli" holati olib tashlandi (ustoz ro'yxati: keldi, kelmadi, kechikdi).
-- Eski sababli yozuvlar "kelmadi" bo'ladi, sababi izohda qoladi
UPDATE "Attendance"
SET "note" = CASE WHEN "note" IS NULL OR "note" = '' THEN 'Sababli' ELSE 'Sababli: ' || "note" END
WHERE "status" = 'EXCUSED';
UPDATE "Attendance" SET "status" = 'ABSENT' WHERE "status" = 'EXCUSED';
UPDATE "Attendance" SET "notifiedStatus" = 'ABSENT' WHERE "notifiedStatus" = 'EXCUSED';

-- AlterEnum
ALTER TYPE "AttendanceStatus" RENAME TO "AttendanceStatus_old";
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'LATE', 'ABSENT');
ALTER TABLE "Attendance"
  ALTER COLUMN "status" TYPE "AttendanceStatus" USING ("status"::text::"AttendanceStatus"),
  ALTER COLUMN "notifiedStatus" TYPE "AttendanceStatus" USING ("notifiedStatus"::text::"AttendanceStatus");
DROP TYPE "AttendanceStatus_old";

-- T-223: o'quvchi va ota-onaga yuborilgan uy vazifasi va izoh (o'zgarsa "Tuzatish")
ALTER TABLE "Attendance" ADD COLUMN "notifiedHomework" "HomeworkStatus",
ADD COLUMN "notifiedNote" TEXT;
-- Oldin xabar borgan yozuvlar: hozirgi vazifa va izoh yuborilgan deb hisoblanadi (keraksiz "Tuzatish" bo'lmasin)
UPDATE "Attendance" SET "notifiedHomework" = "homework", "notifiedNote" = "note" WHERE "notifiedStatus" IS NOT NULL;
