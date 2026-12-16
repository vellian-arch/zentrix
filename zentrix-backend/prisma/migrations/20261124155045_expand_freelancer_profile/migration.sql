-- CreateEnum
CREATE TYPE "FreelancerEmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'FREELANCE', 'INTERNSHIP', 'VOLUNTEER');

-- CreateEnum
CREATE TYPE "FreelancerEducationLevel" AS ENUM ('HIGH_SCHOOL', 'CERTIFICATE', 'DIPLOMA', 'BACHELORS', 'MASTERS', 'DOCTORATE', 'PROFESSIONAL', 'OTHER');

-- CreateEnum
CREATE TYPE "FreelancerWorkArrangement" AS ENUM ('REMOTE', 'HYBRID', 'ONSITE');

-- CreateEnum
CREATE TYPE "FreelancerEngagementType" AS ENUM ('PROJECT_BASED', 'HOURLY', 'FIXED_PRICE', 'FULL_TIME', 'PART_TIME', 'CONTRACT');

-- CreateEnum
CREATE TYPE "FreelancerWorkingHours" AS ENUM ('FLEXIBLE', 'BUSINESS_HOURS', 'DAYTIME', 'EVENING', 'NIGHT');

-- CreateEnum
CREATE TYPE "FreelancerRecordVerificationStatus" AS ENUM ('SELF_REPORTED', 'PENDING', 'VERIFIED', 'REJECTED');

-- CreateTable
CREATE TABLE "freelancer_employment" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "companyName" VARCHAR(180) NOT NULL,
    "jobTitle" VARCHAR(180) NOT NULL,
    "employmentType" "FreelancerEmploymentType" NOT NULL,
    "location" VARCHAR(180),
    "description" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "verificationStatus" "FreelancerRecordVerificationStatus" NOT NULL DEFAULT 'SELF_REPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_employment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "freelancer_education" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "institution" VARCHAR(180) NOT NULL,
    "qualification" VARCHAR(180) NOT NULL,
    "educationLevel" "FreelancerEducationLevel" NOT NULL,
    "fieldOfStudy" VARCHAR(180),
    "description" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "grade" VARCHAR(100),
    "verificationStatus" "FreelancerRecordVerificationStatus" NOT NULL DEFAULT 'SELF_REPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_education_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "freelancer_certifications" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "issuingOrganization" VARCHAR(180) NOT NULL,
    "credentialId" VARCHAR(180),
    "credentialUrl" VARCHAR(500),
    "issuedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "verificationStatus" "FreelancerRecordVerificationStatus" NOT NULL DEFAULT 'SELF_REPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_certifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "freelancer_work_preferences" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "engagementTypes" "FreelancerEngagementType"[] DEFAULT ARRAY[]::"FreelancerEngagementType"[],
    "workArrangements" "FreelancerWorkArrangement"[] DEFAULT ARRAY[]::"FreelancerWorkArrangement"[],
    "workingHours" "FreelancerWorkingHours" NOT NULL DEFAULT 'FLEXIBLE',
    "minimumHourlyRate" DECIMAL(12,2),
    "currency" VARCHAR(3),
    "willingToRelocate" BOOLEAN NOT NULL DEFAULT false,
    "availableFrom" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_work_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "freelancer_experience_records" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "projectTitle" VARCHAR(180) NOT NULL,
    "clientName" VARCHAR(180),
    "description" TEXT,
    "technologies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "projectReference" VARCHAR(500),
    "startedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "verificationStatus" "FreelancerRecordVerificationStatus" NOT NULL DEFAULT 'SELF_REPORTED',
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_experience_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "freelancer_score_snapshots" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "experienceScore" DECIMAL(5,2) NOT NULL,
    "reliabilityScore" DECIMAL(5,2) NOT NULL,
    "feedbackScore" DECIMAL(5,2) NOT NULL,
    "skillsScore" DECIMAL(5,2) NOT NULL,
    "portfolioScore" DECIMAL(5,2) NOT NULL,
    "totalScore" DECIMAL(5,2) NOT NULL,
    "scoringVersion" VARCHAR(20) NOT NULL DEFAULT '1.0',
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "freelancer_score_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "freelancer_employment_freelancerProfileId_startDate_idx" ON "freelancer_employment"("freelancerProfileId", "startDate");

-- CreateIndex
CREATE INDEX "freelancer_employment_verificationStatus_idx" ON "freelancer_employment"("verificationStatus");

-- CreateIndex
CREATE INDEX "freelancer_education_freelancerProfileId_idx" ON "freelancer_education"("freelancerProfileId");

-- CreateIndex
CREATE INDEX "freelancer_education_verificationStatus_idx" ON "freelancer_education"("verificationStatus");

-- CreateIndex
CREATE INDEX "freelancer_certifications_freelancerProfileId_idx" ON "freelancer_certifications"("freelancerProfileId");

-- CreateIndex
CREATE INDEX "freelancer_certifications_verificationStatus_idx" ON "freelancer_certifications"("verificationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_work_preferences_freelancerProfileId_key" ON "freelancer_work_preferences"("freelancerProfileId");

-- CreateIndex
CREATE INDEX "freelancer_experience_records_freelancerProfileId_verificat_idx" ON "freelancer_experience_records"("freelancerProfileId", "verificationStatus");

-- CreateIndex
CREATE INDEX "freelancer_experience_records_startedAt_completedAt_idx" ON "freelancer_experience_records"("startedAt", "completedAt");

-- CreateIndex
CREATE INDEX "freelancer_score_snapshots_freelancerProfileId_calculatedAt_idx" ON "freelancer_score_snapshots"("freelancerProfileId", "calculatedAt");

-- CreateIndex
CREATE INDEX "freelancer_score_snapshots_totalScore_idx" ON "freelancer_score_snapshots"("totalScore");

-- AddForeignKey
ALTER TABLE "freelancer_employment" ADD CONSTRAINT "freelancer_employment_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_education" ADD CONSTRAINT "freelancer_education_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_certifications" ADD CONSTRAINT "freelancer_certifications_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_work_preferences" ADD CONSTRAINT "freelancer_work_preferences_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_experience_records" ADD CONSTRAINT "freelancer_experience_records_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_score_snapshots" ADD CONSTRAINT "freelancer_score_snapshots_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
