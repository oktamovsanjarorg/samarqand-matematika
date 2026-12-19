-- T-404: tez testda qoralama (chernovik) rasmlari va ularning AI tahlili
ALTER TABLE "QuickTest" ADD COLUMN "draftRequired" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "QuickDraftPhoto" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QuickDraftPhoto_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QuickDraftReview" (
    "attemptId" TEXT NOT NULL,
    "status" "AiReviewStatus" NOT NULL DEFAULT 'PENDING',
    "tries" INTEGER NOT NULL DEFAULT 0,
    "verdict" JSONB,
    "flagged" INTEGER NOT NULL DEFAULT 0,
    "provider" TEXT,
    "disagreed" BOOLEAN NOT NULL DEFAULT false,
    "disagreedById" TEXT,
    "disagreedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "doneAt" TIMESTAMPTZ,
    CONSTRAINT "QuickDraftReview_pkey" PRIMARY KEY ("attemptId")
);

CREATE INDEX "QuickDraftPhoto_attemptId_idx" ON "QuickDraftPhoto"("attemptId");
CREATE INDEX "QuickDraftReview_status_createdAt_idx" ON "QuickDraftReview"("status", "createdAt");

ALTER TABLE "QuickDraftPhoto" ADD CONSTRAINT "QuickDraftPhoto_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "QuickAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuickDraftReview" ADD CONSTRAINT "QuickDraftReview_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "QuickAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuickDraftReview" ADD CONSTRAINT "QuickDraftReview_disagreedById_fkey" FOREIGN KEY ("disagreedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
