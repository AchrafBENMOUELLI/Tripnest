-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'TWO_FACTOR_ON';
ALTER TYPE "NotificationType" ADD VALUE 'TWO_FACTOR_OFF';

-- CreateTable
CREATE TABLE "MfaAuthenticator" (
    "userId" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "pendingSecret" TEXT,
    "lastUsedStep" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MfaAuthenticator_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "MfaRecoveryCode" (
    "userId" TEXT NOT NULL,
    "hash" TEXT NOT NULL,

    CONSTRAINT "MfaRecoveryCode_pkey" PRIMARY KEY ("userId","hash")
);

-- CreateTable
CREATE TABLE "MfaFailure" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "at" BIGINT NOT NULL,

    CONSTRAINT "MfaFailure_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MfaFailure_userId_at_idx" ON "MfaFailure"("userId", "at");
