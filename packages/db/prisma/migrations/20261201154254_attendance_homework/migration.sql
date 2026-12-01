-- CreateEnum
CREATE TYPE "HomeworkStatus" AS ENUM ('DONE', 'NOT_DONE', 'PARTIAL');

-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN     "homework" "HomeworkStatus";
