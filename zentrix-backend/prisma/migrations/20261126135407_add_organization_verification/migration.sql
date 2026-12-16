-- CreateEnum
CREATE TYPE "OrganizationVerificationSubmissionStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "organization_verifications" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "submittedById" UUID NOT NULL,
    "registrationNumber" VARCHAR(150),
    "registrationCountry" VARCHAR(100),
    "status" "OrganizationVerificationSubmissionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewerId" UUID,
    "reviewNotes" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_verification_evidence" (
    "id" UUID NOT NULL,
    "verificationId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_verification_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "organization_verifications_organizationId_status_idx" ON "organization_verifications"("organizationId", "status");

-- CreateIndex
CREATE INDEX "organization_verifications_submittedById_idx" ON "organization_verifications"("submittedById");

-- CreateIndex
CREATE INDEX "organization_verifications_reviewerId_idx" ON "organization_verifications"("reviewerId");

-- CreateIndex
CREATE INDEX "organization_verifications_submittedAt_idx" ON "organization_verifications"("submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "organization_verification_evidence_fileId_key" ON "organization_verification_evidence"("fileId");

-- CreateIndex
CREATE INDEX "organization_verification_evidence_verificationId_idx" ON "organization_verification_evidence"("verificationId");

-- AddForeignKey
ALTER TABLE "organization_verifications" ADD CONSTRAINT "organization_verifications_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_verifications" ADD CONSTRAINT "organization_verifications_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_verifications" ADD CONSTRAINT "organization_verifications_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_verification_evidence" ADD CONSTRAINT "organization_verification_evidence_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "organization_verifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_verification_evidence" ADD CONSTRAINT "organization_verification_evidence_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
