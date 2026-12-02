-- CreateTable
CREATE TABLE "SubscriptionRedeemCode" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "code" TEXT NOT NULL,
    "planCode" TEXT NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "maxUses" INTEGER NOT NULL DEFAULT 1,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "note" TEXT,
    "expiresAt" DATETIME,
    "createdByAdminId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "SubscriptionRedeemRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "codeId" INTEGER NOT NULL,
    "technicianId" INTEGER NOT NULL,
    "planCode" TEXT NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "redeemedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SubscriptionRedeemRecord_codeId_fkey" FOREIGN KEY ("codeId") REFERENCES "SubscriptionRedeemCode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SubscriptionRedeemRecord_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "Technician" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionRedeemCode_code_key" ON "SubscriptionRedeemCode"("code");

-- CreateIndex
CREATE INDEX "SubscriptionRedeemCode_status_expiresAt_idx" ON "SubscriptionRedeemCode"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "SubscriptionRedeemCode_planCode_idx" ON "SubscriptionRedeemCode"("planCode");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionRedeemRecord_codeId_technicianId_key" ON "SubscriptionRedeemRecord"("codeId", "technicianId");

-- CreateIndex
CREATE INDEX "SubscriptionRedeemRecord_technicianId_redeemedAt_idx" ON "SubscriptionRedeemRecord"("technicianId", "redeemedAt");
