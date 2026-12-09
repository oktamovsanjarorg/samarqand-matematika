-- CreateEnum
CREATE TYPE "QuickPolicy" AS ENUM ('NOW', 'AFTER_CLOSE', 'NEVER');

-- CreateTable
CREATE TABLE "QuickTest" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "questionCount" INTEGER NOT NULL,
    "sections" JSONB NOT NULL,
    "answerKey" JSONB NOT NULL DEFAULT '[]',
    "keyVersion" INTEGER NOT NULL DEFAULT 1,
    "pages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "groupIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "opensAt" TIMESTAMPTZ,
    "closesAt" TIMESTAMPTZ,
    "durationMin" INTEGER,
    "showResult" "QuickPolicy" NOT NULL DEFAULT 'NOW',
    "showAnswers" "QuickPolicy" NOT NULL DEFAULT 'AFTER_CLOSE',
    "publishedAt" TIMESTAMPTZ,
    "announcedAt" TIMESTAMPTZ,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "QuickTest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuickAttempt" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "startedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadlineAt" TIMESTAMPTZ,
    "submittedAt" TIMESTAMPTZ,
    "score" DOUBLE PRECISION,
    "maxScore" DOUBLE PRECISION,
    "correct" INTEGER NOT NULL DEFAULT 0,
    "wrong" INTEGER NOT NULL DEFAULT 0,
    "blank" INTEGER NOT NULL DEFAULT 0,
    "states" JSONB NOT NULL DEFAULT '[]',
    "keyVersion" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "QuickAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuickTest_publishedAt_idx" ON "QuickTest"("publishedAt");

-- CreateIndex
CREATE INDEX "QuickAttempt_userId_idx" ON "QuickAttempt"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "QuickAttempt_testId_userId_key" ON "QuickAttempt"("testId", "userId");

-- AddForeignKey
ALTER TABLE "QuickTest" ADD CONSTRAINT "QuickTest_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickAttempt" ADD CONSTRAINT "QuickAttempt_testId_fkey" FOREIGN KEY ("testId") REFERENCES "QuickTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickAttempt" ADD CONSTRAINT "QuickAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
