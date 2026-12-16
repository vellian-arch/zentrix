-- CreateEnum
CREATE TYPE "FreelancerVerificationType" AS ENUM ('IDENTITY', 'EDUCATION', 'PROFESSIONAL_CERTIFICATION', 'EMPLOYMENT', 'PROJECT_EXPERIENCE');

-- CreateEnum
CREATE TYPE "FreelancerVerificationStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FreelancerVerificationLevel" AS ENUM ('BASIC', 'PROFESSIONAL', 'EXPERT');

-- CreateTable
CREATE TABLE "freelancer_verifications" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "type" "FreelancerVerificationType" NOT NULL,
    "status" "FreelancerVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "level" "FreelancerVerificationLevel" NOT NULL DEFAULT 'BASIC',
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "issuingOrganization" VARCHAR(180),
    "credentialNumber" VARCHAR(150),
    "credentialUrl" VARCHAR(500),
    "evidenceUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "issuedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "reviewerId" UUID,
    "reviewNotes" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "freelancer_verifications_freelancerProfileId_status_idx" ON "freelancer_verifications"("freelancerProfileId", "status");

-- CreateIndex
CREATE INDEX "freelancer_verifications_type_status_idx" ON "freelancer_verifications"("type", "status");

-- CreateIndex
CREATE INDEX "freelancer_verifications_reviewerId_idx" ON "freelancer_verifications"("reviewerId");

-- CreateIndex
CREATE INDEX "freelancer_verifications_submittedAt_idx" ON "freelancer_verifications"("submittedAt");

-- AddForeignKey
ALTER TABLE "freelancer_verifications" ADD CONSTRAINT "freelancer_verifications_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
