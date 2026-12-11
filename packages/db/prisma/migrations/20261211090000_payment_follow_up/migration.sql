-- T-361: qarzdor bilan ishlash (qo'ng'iroq, va'da, sabab, eslatma)
CREATE TYPE "FollowUpKind" AS ENUM ('CALL', 'PROMISE', 'REASON', 'REMIND');

CREATE TABLE "PaymentFollowUp" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "FollowUpKind" NOT NULL,
    "note" TEXT,
    "promisedAt" DATE,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentFollowUp_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PaymentFollowUp_userId_createdAt_idx" ON "PaymentFollowUp"("userId", "createdAt");

ALTER TABLE "PaymentFollowUp" ADD CONSTRAINT "PaymentFollowUp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentFollowUp" ADD CONSTRAINT "PaymentFollowUp_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
