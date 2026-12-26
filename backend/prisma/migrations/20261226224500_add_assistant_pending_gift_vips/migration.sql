-- CreateTable
CREATE TABLE "AssistantPendingGiftVip" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "phone" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'admin_manual',
    "orderNo" TEXT,
    "packageName" TEXT,
    "deliveryLinkId" INTEGER,
    "externalClaimId" INTEGER,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "fulfilledTechnicianId" INTEGER,
    "fulfilledPlanName" TEXT,
    "fulfilledExpiredAt" DATETIME,
    "fulfilledAt" DATETIME,
    "createdByAdminId" INTEGER,
    "createdByAdminName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "AssistantPendingGiftVip_phone_status_idx" ON "AssistantPendingGiftVip"("phone", "status");

-- CreateIndex
CREATE INDEX "AssistantPendingGiftVip_status_createdAt_idx" ON "AssistantPendingGiftVip"("status", "createdAt");
