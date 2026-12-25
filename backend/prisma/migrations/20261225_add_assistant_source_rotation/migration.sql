-- Add version to AssistantSkillPackage and source snapshot fields to AssistantDeliveryLink for automatic source-link rotation
ALTER TABLE "AssistantSkillPackage" ADD COLUMN "version" TEXT NOT NULL DEFAULT 'v1.0';
ALTER TABLE "AssistantDeliveryLink" ADD COLUMN "sourceUrlSnapshot" TEXT;
ALTER TABLE "AssistantDeliveryLink" ADD COLUMN "sourceVersionSnapshot" TEXT;
