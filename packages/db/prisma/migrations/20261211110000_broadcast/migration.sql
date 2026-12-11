-- T-362: e'lon alohida jadvalda: rasm, kimga yetgani va qaytarib olish
ALTER TABLE "BroadcastPlan" ADD COLUMN "photo" TEXT;

CREATE TABLE "Broadcast" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "audience" TEXT NOT NULL,
    "groupId" TEXT,
    "photo" TEXT,
    "recipients" INTEGER NOT NULL DEFAULT 0,
    "sent" INTEGER NOT NULL DEFAULT 0,
    "recalledAt" TIMESTAMPTZ,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Broadcast_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BroadcastDelivery" (
    "broadcastId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chatId" BIGINT,
    "messageId" INTEGER,

    CONSTRAINT "BroadcastDelivery_pkey" PRIMARY KEY ("broadcastId", "userId")
);

CREATE INDEX "Broadcast_createdAt_idx" ON "Broadcast"("createdAt");
CREATE INDEX "BroadcastDelivery_userId_idx" ON "BroadcastDelivery"("userId");

ALTER TABLE "Broadcast" ADD CONSTRAINT "Broadcast_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BroadcastDelivery" ADD CONSTRAINT "BroadcastDelivery_broadcastId_fkey" FOREIGN KEY ("broadcastId") REFERENCES "Broadcast"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BroadcastDelivery" ADD CONSTRAINT "BroadcastDelivery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tarix jurnaldan ko'chiriladi (jurnal o'zgarmaydi)
INSERT INTO "Broadcast" ("id", "text", "audience", "groupId", "recipients", "sent", "createdById", "createdAt")
SELECT "id", "data"->>'text', "data"->>'audience', "data"->>'groupId',
       COALESCE(("data"->>'recipients')::int, 0), COALESCE(("data"->>'sent')::int, 0), "actorId", "createdAt"
FROM "AuditLog"
WHERE "action" = 'broadcast.send' AND "data"->>'text' IS NOT NULL AND "data"->>'audience' IS NOT NULL;
