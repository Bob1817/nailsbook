CREATE TABLE IF NOT EXISTS "AssistantConfig" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "basicPrice" TEXT,
    "basicOriginalPrice" TEXT,
    "basicPromoNote" TEXT,
    "proPrice" TEXT,
    "proOriginalPrice" TEXT,
    "proPromoNote" TEXT,
    "promoBannerNote" TEXT,
    "xianyuUrl" TEXT,
    "cozeUrl" TEXT,
    "xianyuAccount" TEXT,
    "officialWechatQrUrl" TEXT,
    "trialShareQrUrl" TEXT,
    "trialShareUrl" TEXT,
    "basicShareQrUrl" TEXT,
    "basicShareUrl" TEXT,
    "proShareQrUrl" TEXT,
    "proShareUrl" TEXT,
    "changelogJson" TEXT,
    "faqsJson" TEXT,
    "updatedBy" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "AssistantConfigChangeLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "adminUserId" INTEGER,
    "adminName" TEXT,
    "fieldKey" TEXT NOT NULL,
    "fieldLabel" TEXT NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "AssistantConfigChangeLog_createdAt_idx" ON "AssistantConfigChangeLog"("createdAt");
CREATE INDEX IF NOT EXISTS "AssistantConfigChangeLog_fieldKey_createdAt_idx" ON "AssistantConfigChangeLog"("fieldKey", "createdAt");

CREATE TABLE IF NOT EXISTS "AssistantDeliveryLink" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "token" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "orderNote" TEXT,
    "maxOpens" INTEGER NOT NULL DEFAULT 3,
    "openCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "lastOpenedAt" DATETIME,
    "createdByAdminId" INTEGER,
    "createdByAdminName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "AssistantDeliveryLink_token_key" ON "AssistantDeliveryLink"("token");
CREATE INDEX IF NOT EXISTS "AssistantDeliveryLink_createdAt_idx" ON "AssistantDeliveryLink"("createdAt");
CREATE INDEX IF NOT EXISTS "AssistantDeliveryLink_tier_expiresAt_idx" ON "AssistantDeliveryLink"("tier", "expiresAt");
