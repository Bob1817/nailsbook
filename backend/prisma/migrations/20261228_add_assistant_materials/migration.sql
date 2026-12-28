-- Add bundle ZIP fields to AssistantSkillPackage
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "bundleZipKey" TEXT;
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "bundleZipProvider" TEXT;
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "bundleZipVersion" TEXT;
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "bundleZipSizeBytes" INTEGER;
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "bundleZipUpdatedAt" DATETIME;

-- Create AssistantMaterial table
CREATE TABLE IF NOT EXISTS "AssistantMaterial" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "code" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "stage" INTEGER NOT NULL DEFAULT 0,
  "category" TEXT NOT NULL DEFAULT 'pdf',
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL DEFAULT 0,
  "storageKey" TEXT NOT NULL,
  "storageProvider" TEXT NOT NULL DEFAULT 'local',
  "version" TEXT NOT NULL DEFAULT 'v4.1',
  "releaseNotes" TEXT,
  "packageCodesJson" TEXT NOT NULL DEFAULT '["onlynail-master"]',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdBy" INTEGER,
  "updatedBy" INTEGER,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "AssistantMaterial_code_key" ON "AssistantMaterial"("code");
CREATE INDEX IF NOT EXISTS "AssistantMaterial_stage_sortOrder_idx" ON "AssistantMaterial"("stage", "sortOrder");
CREATE INDEX IF NOT EXISTS "AssistantMaterial_isActive_sortOrder_idx" ON "AssistantMaterial"("isActive", "sortOrder");

-- Create AssistantMaterialVersion table
CREATE TABLE IF NOT EXISTS "AssistantMaterialVersion" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "materialId" INTEGER NOT NULL,
  "version" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL DEFAULT 0,
  "storageKey" TEXT NOT NULL,
  "storageProvider" TEXT NOT NULL DEFAULT 'local',
  "releaseNotes" TEXT,
  "uploadedBy" INTEGER,
  "uploadedByName" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AssistantMaterialVersion_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "AssistantMaterial" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AssistantMaterialVersion_materialId_createdAt_idx" ON "AssistantMaterialVersion"("materialId", "createdAt");
