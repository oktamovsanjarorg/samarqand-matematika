-- CreateTable
CREATE TABLE "OfflineAbsence" (
    "id" TEXT NOT NULL,
    "offlineTestId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "note" TEXT,
    "parents" INTEGER NOT NULL,
    "notifiedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfflineAbsence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OfflineAbsence_offlineTestId_userId_key" ON "OfflineAbsence"("offlineTestId", "userId");

-- AddForeignKey
ALTER TABLE "OfflineAbsence" ADD CONSTRAINT "OfflineAbsence_offlineTestId_fkey" FOREIGN KEY ("offlineTestId") REFERENCES "OfflineTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfflineAbsence" ADD CONSTRAINT "OfflineAbsence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
