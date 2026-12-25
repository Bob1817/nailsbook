-- CreateTable
CREATE TABLE "AssistantOrder" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "orderNo" TEXT NOT NULL,
    "packageId" INTEGER NOT NULL,
    "packageName" TEXT NOT NULL,
    "packageVersion" TEXT NOT NULL DEFAULT 'v1.0',
    "phone" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'wechat',
    "tradeType" TEXT NOT NULL DEFAULT 'native',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "providerTradeNo" TEXT,
    "payPayloadJson" TEXT,
    "agreedRefundPolicyAt" DATETIME NOT NULL,
    "deliveryLinkId" INTEGER,
    "reissueCount" INTEGER NOT NULL DEFAULT 0,
    "smsSentAt" DATETIME,
    "smsError" TEXT,
    "paidAt" DATETIME,
    "refundNo" TEXT,
    "providerRefundId" TEXT,
    "refundAmountCents" INTEGER,
    "refundReason" TEXT,
    "refundRequestedAt" DATETIME,
    "refundedAt" DATETIME,
    "refundedByAdminId" INTEGER,
    "refundedByAdminName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssistantOrder_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "AssistantSkillPackage" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AssistantOrder_deliveryLinkId_fkey" FOREIGN KEY ("deliveryLinkId") REFERENCES "AssistantDeliveryLink" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "AssistantOrder_orderNo_key" ON "AssistantOrder"("orderNo");

-- CreateIndex
CREATE UNIQUE INDEX "AssistantOrder_providerTradeNo_key" ON "AssistantOrder"("providerTradeNo");

-- CreateIndex
CREATE UNIQUE INDEX "AssistantOrder_refundNo_key" ON "AssistantOrder"("refundNo");

-- CreateIndex
CREATE INDEX "AssistantOrder_phone_createdAt_idx" ON "AssistantOrder"("phone", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantOrder_status_createdAt_idx" ON "AssistantOrder"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantOrder_packageId_createdAt_idx" ON "AssistantOrder"("packageId", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantOrder_deliveryLinkId_idx" ON "AssistantOrder"("deliveryLinkId");
