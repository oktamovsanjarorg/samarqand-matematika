-- CreateEnum
CREATE TYPE "StaffPermission" AS ENUM ('CONTENT', 'TESTS', 'STUDENTS', 'GROUPS', 'PAYMENTS', 'CHATS');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "permissions" "StaffPermission"[] DEFAULT ARRAY[]::"StaffPermission"[];

-- T-198: mavjud yordamchilar avvalgidek hamma bo'limni ko'radi
UPDATE "User" SET "permissions" = ARRAY['CONTENT','TESTS','STUDENTS','GROUPS','PAYMENTS','CHATS']::"StaffPermission"[] WHERE "role" = 'ASSISTANT';
