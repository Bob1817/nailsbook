-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Customer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "technicianId" INTEGER NOT NULL,
    "clientUserId" INTEGER,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "avatarUrl" TEXT,
    "gender" TEXT,
    "birthday" DATETIME,
    "address" TEXT,
    "tags" TEXT,
    "notes" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'historical',
    "sourceRef" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" DATETIME,
    "completedServiceCount" INTEGER NOT NULL DEFAULT 0,
    "lifetimePaidAmount" REAL NOT NULL DEFAULT 0,
    "lastServiceAt" DATETIME,
    "suggestedMaintenanceAt" DATETIME,
    "lifecycleStage" TEXT NOT NULL DEFAULT 'potential',
    "lifecycleManual" BOOLEAN NOT NULL DEFAULT false,
    "preferredStyles" TEXT,
    "preferredColors" TEXT,
    "preferredNailShapes" TEXT,
    "preferredNailLengths" TEXT,
    "preferredPriceMin" REAL,
    "preferredPriceMax" REAL,
    "allergies" TEXT,
    "contraindications" TEXT,
    "specialReminders" TEXT,
    "referrer" TEXT,
    "anonymizedAt" DATETIME,
    "pendingProfileReview" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Customer_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "Technician" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Customer_clientUserId_fkey" FOREIGN KEY ("clientUserId") REFERENCES "ClientUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Customer" ("address", "allergies", "anonymizedAt", "archivedAt", "avatarUrl", "birthday", "clientUserId", "completedServiceCount", "contraindications", "createdAt", "gender", "id", "lastServiceAt", "lifecycleManual", "lifecycleStage", "lifetimePaidAmount", "name", "notes", "phone", "preferredColors", "preferredNailLengths", "preferredNailShapes", "preferredPriceMax", "preferredPriceMin", "preferredStyles", "referrer", "sourceRef", "sourceType", "specialReminders", "suggestedMaintenanceAt", "tags", "technicianId", "updatedAt") SELECT "address", "allergies", "anonymizedAt", "archivedAt", "avatarUrl", "birthday", "clientUserId", "completedServiceCount", "contraindications", "createdAt", "gender", "id", "lastServiceAt", "lifecycleManual", "lifecycleStage", "lifetimePaidAmount", "name", "notes", "phone", "preferredColors", "preferredNailLengths", "preferredNailShapes", "preferredPriceMax", "preferredPriceMin", "preferredStyles", "referrer", "sourceRef", "sourceType", "specialReminders", "suggestedMaintenanceAt", "tags", "technicianId", "updatedAt" FROM "Customer";
DROP TABLE "Customer";
ALTER TABLE "new_Customer" RENAME TO "Customer";
CREATE INDEX "Customer_technicianId_idx" ON "Customer"("technicianId");
CREATE INDEX "Customer_technicianId_archivedAt_idx" ON "Customer"("technicianId", "archivedAt");
CREATE INDEX "Customer_technicianId_pendingProfileReview_idx" ON "Customer"("technicianId", "pendingProfileReview");
CREATE INDEX "Customer_clientUserId_idx" ON "Customer"("clientUserId");
CREATE INDEX "Customer_phone_idx" ON "Customer"("phone");
CREATE UNIQUE INDEX "Customer_technicianId_clientUserId_key" ON "Customer"("technicianId", "clientUserId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
