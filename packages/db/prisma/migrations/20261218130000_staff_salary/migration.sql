-- t1218: yordamchilar oyligi: belgilangan summa va oy bo'yicha chiqarilgan oyliklar
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "salaryUzs" INTEGER;

-- CreateTable
CREATE TABLE "StaffSalary" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "amountUzs" INTEGER NOT NULL,
    "note" TEXT,
    "paidAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidById" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffSalary_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StaffSalary_month_idx" ON "StaffSalary"("month");

-- CreateIndex
CREATE UNIQUE INDEX "StaffSalary_staffId_month_key" ON "StaffSalary"("staffId", "month");

-- AddForeignKey
ALTER TABLE "StaffSalary" ADD CONSTRAINT "StaffSalary_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffSalary" ADD CONSTRAINT "StaffSalary_paidById_fkey" FOREIGN KEY ("paidById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

