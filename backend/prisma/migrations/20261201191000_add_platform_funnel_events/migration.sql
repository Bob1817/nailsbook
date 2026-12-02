-- CreateTable
CREATE TABLE "PlatformFunnelEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "visitorId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'website',
    "sourceChannel" TEXT NOT NULL DEFAULT 'direct',
    "pagePath" TEXT,
    "technicianId" INTEGER,
    "dedupeKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "PlatformFunnelEvent_dedupeKey_key" ON "PlatformFunnelEvent"("dedupeKey");

-- CreateIndex
CREATE INDEX "PlatformFunnelEvent_eventType_createdAt_idx" ON "PlatformFunnelEvent"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "PlatformFunnelEvent_platform_sourceChannel_createdAt_idx" ON "PlatformFunnelEvent"("platform", "sourceChannel", "createdAt");

-- CreateIndex
CREATE INDEX "PlatformFunnelEvent_visitorId_eventType_createdAt_idx" ON "PlatformFunnelEvent"("visitorId", "eventType", "createdAt");
