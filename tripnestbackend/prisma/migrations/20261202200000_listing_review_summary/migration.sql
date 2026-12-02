-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "reviewSummary" TEXT,
ADD COLUMN     "reviewSummaryCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reviewSummaryHighlights" TEXT[] DEFAULT ARRAY[]::TEXT[];

