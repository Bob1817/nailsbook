-- AlterTable
-- 生产库为 SQLite：不支持 ADD COLUMN IF NOT EXISTS、SERIAL 和 DO 块。
ALTER TABLE "TechnicianActivity" ADD COLUMN "activityType" TEXT NOT NULL DEFAULT 'promo';
ALTER TABLE "TechnicianActivity" ADD COLUMN "modelConfig" TEXT NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "TechnicianActivityBooking" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "activityId" INTEGER NOT NULL,
  "technicianId" INTEGER NOT NULL,
  "clientName" TEXT NOT NULL,
  "clientPhone" TEXT NOT NULL,
  "preferredDate" TEXT,
  "note" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TechnicianActivityBooking_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "TechnicianActivity" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TechnicianActivityBooking_activityId_status_idx"
  ON "TechnicianActivityBooking"("activityId", "status");

-- CreateIndex
CREATE INDEX "TechnicianActivityBooking_technicianId_status_idx"
  ON "TechnicianActivityBooking"("technicianId", "status");
