-- AlterTable
ALTER TABLE "Technician" ADD COLUMN "calendarToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Technician_calendarToken_key" ON "Technician"("calendarToken");
