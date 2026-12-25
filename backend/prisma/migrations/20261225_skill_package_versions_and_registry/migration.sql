ALTER TABLE "AssistantSkillPackage" ADD COLUMN "skillCode" TEXT;
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "workbuddyUrl" TEXT;
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "releaseStatus" TEXT NOT NULL DEFAULT 'synced';
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "updateFreq" TEXT;
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "implementedFeaturesJson" TEXT;
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "pendingFeaturesJson" TEXT;
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "changelogJson" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "AssistantSkillPackage_skillCode_key"
  ON "AssistantSkillPackage"("skillCode");

CREATE TABLE IF NOT EXISTS "AssistantSkillPackageVersion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "packageId" INTEGER NOT NULL,
    "version" TEXT NOT NULL,
    "releaseNotes" TEXT,
    "sourceUrl" TEXT,
    "workbuddyUrl" TEXT,
    "publishedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssistantSkillPackageVersion_packageId_fkey"
      FOREIGN KEY ("packageId") REFERENCES "AssistantSkillPackage" ("id")
      ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AssistantSkillPackageVersion_packageId_publishedAt_idx"
  ON "AssistantSkillPackageVersion"("packageId", "publishedAt");
