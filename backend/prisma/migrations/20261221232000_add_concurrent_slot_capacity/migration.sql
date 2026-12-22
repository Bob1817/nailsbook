-- Support multi-guest concurrent booking capacity (default 1, optional per-day override)
ALTER TABLE "Technician" ADD COLUMN "concurrentSlotCapacity" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "TechnicianBookingDay" ADD COLUMN "slotCapacity" INTEGER;

-- Allow multiple concurrent orders to start at the same timestamp when slotCapacity > 1
DROP INDEX IF EXISTS "BlockedTimeSlot_techId_startTime_key";
CREATE INDEX IF NOT EXISTS "BlockedTimeSlot_techId_startTime_idx" ON "BlockedTimeSlot"("techId", "startTime");
