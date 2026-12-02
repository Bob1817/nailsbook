-- Add nailShape column to ServiceRecord for REQ-02 15-second completion archive
ALTER TABLE "ServiceRecord" ADD COLUMN "nailShape" TEXT;
