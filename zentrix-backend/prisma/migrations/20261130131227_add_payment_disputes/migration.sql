-- CreateEnum
CREATE TYPE "PaymentDisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'AWAITING_RESPONSE', 'RESOLVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "PaymentDisputeReason" AS ENUM ('NON_PAYMENT', 'INCOMPLETE_WORK', 'POOR_QUALITY', 'MISREPRESENTATION', 'UNAUTHORIZED_CHARGES', 'REFUND_DISAGREEMENT', 'CONTRACT_VIOLATION', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentDisputeResolution" AS ENUM ('RELEASE_TO_FREELANCER', 'REFUND_TO_COMPANY', 'PARTIAL_REFUND', 'MUTUAL_SETTLEMENT', 'NO_ACTION');

-- CreateTable
CREATE TABLE "payment_disputes" (
    "id" UUID NOT NULL,
    "agreementId" UUID NOT NULL,
    "openedById" UUID NOT NULL,
    "resolvedById" UUID,
    "reason" "PaymentDisputeReason" NOT NULL,
    "description" TEXT NOT NULL,
    "status" "PaymentDisputeStatus" NOT NULL DEFAULT 'OPEN',
    "resolution" "PaymentDisputeResolution",
    "resolutionNotes" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_disputes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_dispute_activities" (
    "id" UUID NOT NULL,
    "disputeId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_dispute_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payment_disputes_agreementId_status_idx" ON "payment_disputes"("agreementId", "status");

-- CreateIndex
CREATE INDEX "payment_disputes_openedById_status_idx" ON "payment_disputes"("openedById", "status");

-- CreateIndex
CREATE INDEX "payment_disputes_status_createdAt_idx" ON "payment_disputes"("status", "createdAt");

-- CreateIndex
CREATE INDEX "payment_dispute_activities_disputeId_createdAt_idx" ON "payment_dispute_activities"("disputeId", "createdAt");

-- CreateIndex
CREATE INDEX "payment_dispute_activities_actorId_idx" ON "payment_dispute_activities"("actorId");

-- AddForeignKey
ALTER TABLE "payment_disputes" ADD CONSTRAINT "payment_disputes_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "payment_agreements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_disputes" ADD CONSTRAINT "payment_disputes_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_disputes" ADD CONSTRAINT "payment_disputes_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_dispute_activities" ADD CONSTRAINT "payment_dispute_activities_disputeId_fkey" FOREIGN KEY ("disputeId") REFERENCES "payment_disputes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_dispute_activities" ADD CONSTRAINT "payment_dispute_activities_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
