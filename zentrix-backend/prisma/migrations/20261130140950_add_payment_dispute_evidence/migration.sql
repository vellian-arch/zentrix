-- AlterEnum
ALTER TYPE "StoredFilePurpose" ADD VALUE 'DISPUTE_EVIDENCE';

-- AlterTable
ALTER TABLE "payment_disputes" ADD COLUMN     "previousAgreementStatus" "PaymentAgreementStatus";

-- CreateTable
CREATE TABLE "payment_dispute_evidence" (
    "id" UUID NOT NULL,
    "disputeId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "description" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_dispute_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_dispute_evidence_fileId_key" ON "payment_dispute_evidence"("fileId");

-- CreateIndex
CREATE INDEX "payment_dispute_evidence_disputeId_createdAt_idx" ON "payment_dispute_evidence"("disputeId", "createdAt");

-- AddForeignKey
ALTER TABLE "payment_dispute_evidence" ADD CONSTRAINT "payment_dispute_evidence_disputeId_fkey" FOREIGN KEY ("disputeId") REFERENCES "payment_disputes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_dispute_evidence" ADD CONSTRAINT "payment_dispute_evidence_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
