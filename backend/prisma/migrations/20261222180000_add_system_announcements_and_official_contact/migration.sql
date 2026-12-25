-- CreateTable
CREATE TABLE IF NOT EXISTS "SystemAnnouncement" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "content" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "deliveryMode" TEXT NOT NULL DEFAULT 'message',
    "showOfficialContact" BOOLEAN NOT NULL DEFAULT false,
    "developerWechat" TEXT,
    "developerQrCodeUrl" TEXT,
    "groupName" TEXT,
    "groupDesc" TEXT,
    "groupQrCodeUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "publishedAt" DATETIME,
    "dispatchedCount" INTEGER NOT NULL DEFAULT 0,
    "createdBy" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "OfficialContactConfig" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "title" TEXT NOT NULL DEFAULT '官方联系',
    "subtitle" TEXT,
    "officialAccountName" TEXT,
    "officialAccountId" TEXT,
    "officialAccountDesc" TEXT,
    "officialAccountQrUrl" TEXT,
    "developerLabel" TEXT,
    "developerWechat" TEXT,
    "developerDesc" TEXT,
    "developerQrUrl" TEXT,
    "groupName" TEXT,
    "groupDesc" TEXT,
    "groupQrUrl" TEXT,
    "serviceHours" TEXT,
    "updatedBy" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SystemAnnouncement_status_publishedAt_idx" ON "SystemAnnouncement"("status", "publishedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SystemAnnouncement_audience_status_idx" ON "SystemAnnouncement"("audience", "status");
