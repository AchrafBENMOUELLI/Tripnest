-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PUBLISHED', 'FLAGGED');

-- AlterTable
ALTER TABLE "Review" ADD COLUMN     "checkedAt" TIMESTAMP(3),
ADD COLUMN     "flagReason" TEXT,
ADD COLUMN     "status" "ReviewStatus" NOT NULL DEFAULT 'PUBLISHED';

-- Reviews written before the check existed count as checked: the AI doesn't reread them all.
UPDATE "Review" SET "checkedAt" = CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "Review_status_idx" ON "Review"("status");
