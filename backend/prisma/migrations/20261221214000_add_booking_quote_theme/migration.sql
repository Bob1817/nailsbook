-- AlterTable
ALTER TABLE "BookingQuote" ADD COLUMN "themeKey" TEXT NOT NULL DEFAULT 'classic';
ALTER TABLE "BookingQuote" ADD COLUMN "greetingNote" TEXT;
