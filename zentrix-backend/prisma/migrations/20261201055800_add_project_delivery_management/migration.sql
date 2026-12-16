-- CreateEnum
CREATE TYPE "ProjectDeliveryStatus" AS ENUM ('WAITING_FOR_CONFIRMATION', 'WAITING_FOR_UPFRONT_PAYMENT', 'IN_PROGRESS', 'SUBMITTED', 'REVISION_REQUESTED', 'APPROVED', 'COMPLETED', 'CANCELLED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "ProjectDeliverySubmissionStatus" AS ENUM ('SUBMITTED', 'REVISION_REQUESTED', 'APPROVED', 'SUPERSEDED');

-- CreateTable
CREATE TABLE "project_deliveries" (
    "id" UUID NOT NULL,
    "agreementId" UUID NOT NULL,
    "status" "ProjectDeliveryStatus" NOT NULL DEFAULT 'WAITING_FOR_CONFIRMATION',
    "startedAt" TIMESTAMP(3),
    "lastSubmittedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_delivery_submissions" (
    "id" UUID NOT NULL,
    "deliveryId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "status" "ProjectDeliverySubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
    "reviewNotes" TEXT,
    "submittedById" UUID NOT NULL,
    "reviewedById" UUID,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_delivery_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_deliveries_agreementId_key" ON "project_deliveries"("agreementId");

-- CreateIndex
CREATE INDEX "project_deliveries_status_updatedAt_idx" ON "project_deliveries"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "project_delivery_submissions_deliveryId_submittedAt_idx" ON "project_delivery_submissions"("deliveryId", "submittedAt");

-- CreateIndex
CREATE INDEX "project_delivery_submissions_status_submittedAt_idx" ON "project_delivery_submissions"("status", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "project_delivery_submissions_deliveryId_version_key" ON "project_delivery_submissions"("deliveryId", "version");

-- AddForeignKey
ALTER TABLE "project_deliveries" ADD CONSTRAINT "project_deliveries_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "payment_agreements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_delivery_submissions" ADD CONSTRAINT "project_delivery_submissions_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "project_deliveries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_delivery_submissions" ADD CONSTRAINT "project_delivery_submissions_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_delivery_submissions" ADD CONSTRAINT "project_delivery_submissions_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
