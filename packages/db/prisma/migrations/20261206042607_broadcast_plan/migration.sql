-- CreateTable
CREATE TABLE "BroadcastPlan" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "audience" TEXT NOT NULL,
    "groupId" TEXT,
    "appButton" BOOLEAN NOT NULL DEFAULT true,
    "sendAt" TIMESTAMPTZ NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BroadcastPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BroadcastPlan_sendAt_idx" ON "BroadcastPlan"("sendAt");

-- AddForeignKey
ALTER TABLE "BroadcastPlan" ADD CONSTRAINT "BroadcastPlan_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
