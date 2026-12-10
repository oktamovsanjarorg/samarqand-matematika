-- T-358: ustoz bilan yozishma (o'quvchi va ota-ona)
CREATE TYPE "MessageDirection" AS ENUM ('IN', 'OUT');

CREATE TABLE "DirectMessage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "direction" "MessageDirection" NOT NULL,
    "text" TEXT NOT NULL,
    "authorId" TEXT,
    "delivered" BOOLEAN NOT NULL DEFAULT true,
    "handledAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DirectMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DirectMessage_userId_createdAt_idx" ON "DirectMessage"("userId", "createdAt");
CREATE INDEX "DirectMessage_direction_handledAt_idx" ON "DirectMessage"("direction", "handledAt");

ALTER TABLE "DirectMessage" ADD CONSTRAINT "DirectMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DirectMessage" ADD CONSTRAINT "DirectMessage_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
