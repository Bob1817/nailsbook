-- CreateTable
CREATE TABLE IF NOT EXISTS "AssistantSkillPackage" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "targetAudience" TEXT NOT NULL,
    "price" TEXT NOT NULL,
    "originalPrice" TEXT,
    "description" TEXT NOT NULL,
    "coverImageUrl" TEXT,
    "deliveryQrUrl" TEXT,
    "deliveryUrl" TEXT,
    "installGuide" TEXT,
    "xianyuUrl" TEXT,
    "isListed" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AssistantAutoReplyTemplate" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "scene" TEXT NOT NULL,
    "triggerKeywords" TEXT,
    "content" TEXT NOT NULL,
    "packageId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdBy" INTEGER,
    "updatedBy" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- AlterTable (additive columns on AssistantDeliveryLink)
ALTER TABLE "AssistantDeliveryLink" ADD COLUMN "packageId" INTEGER;
ALTER TABLE "AssistantDeliveryLink" ADD COLUMN "packageName" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AssistantSkillPackage_isListed_sortOrder_idx" ON "AssistantSkillPackage"("isListed", "sortOrder");
CREATE INDEX IF NOT EXISTS "AssistantSkillPackage_stage_sortOrder_idx" ON "AssistantSkillPackage"("stage", "sortOrder");
CREATE INDEX IF NOT EXISTS "AssistantAutoReplyTemplate_scene_isActive_sortOrder_idx" ON "AssistantAutoReplyTemplate"("scene", "isActive", "sortOrder");
CREATE INDEX IF NOT EXISTS "AssistantDeliveryLink_packageId_createdAt_idx" ON "AssistantDeliveryLink"("packageId", "createdAt");
