-- CreateEnum
CREATE TYPE "PaymentDisputeExecutionStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED');

-- AlterTable
ALTER TABLE "payment_disputes" ADD COLUMN     "executionCompletedAt" TIMESTAMP(3),
ADD COLUMN     "executionFailureMessage" TEXT,
ADD COLUMN     "executionReference" VARCHAR(255),
ADD COLUMN     "executionStartedAt" TIMESTAMP(3),
ADD COLUMN     "resolutionAmount" DECIMAL(12,2),
ADD COLUMN     "resolutionExecutionStatus" "PaymentDisputeExecutionStatus";
