-- CreateTable
CREATE TABLE "AssistantExternalClaim" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "platform" TEXT NOT NULL,
    "externalOrderNo" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "packageId" INTEGER NOT NULL,
    "packageName" TEXT NOT NULL,
    "buyerNote" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "rejectReason" TEXT,
    "deliveryLinkId" INTEGER,
    "vipStatus" TEXT,
    "vipMessage" TEXT,
    "reviewedByAdminId" INTEGER,
    "reviewedByAdminName" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssistantExternalClaim_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "AssistantSkillPackage" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AssistantExternalClaim_deliveryLinkId_fkey" FOREIGN KEY ("deliveryLinkId") REFERENCES "AssistantDeliveryLink" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "AssistantExternalClaim_platform_externalOrderNo_key" ON "AssistantExternalClaim"("platform", "externalOrderNo");

-- CreateIndex
CREATE INDEX "AssistantExternalClaim_phone_createdAt_idx" ON "AssistantExternalClaim"("phone", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantExternalClaim_status_createdAt_idx" ON "AssistantExternalClaim"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantExternalClaim_packageId_createdAt_idx" ON "AssistantExternalClaim"("packageId", "createdAt");
