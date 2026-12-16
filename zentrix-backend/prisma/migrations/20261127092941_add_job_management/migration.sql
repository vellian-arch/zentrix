-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'PAUSED', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "JobExperienceLevel" AS ENUM ('ENTRY_LEVEL', 'JUNIOR', 'INTERMEDIATE', 'SENIOR', 'EXPERT');

-- CreateEnum
CREATE TYPE "JobCompensationType" AS ENUM ('FIXED', 'HOURLY', 'RANGE', 'NEGOTIABLE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrganizationActivityAction" ADD VALUE 'JOB_CREATED';
ALTER TYPE "OrganizationActivityAction" ADD VALUE 'JOB_UPDATED';
ALTER TYPE "OrganizationActivityAction" ADD VALUE 'JOB_PUBLISHED';
ALTER TYPE "OrganizationActivityAction" ADD VALUE 'JOB_PAUSED';
ALTER TYPE "OrganizationActivityAction" ADD VALUE 'JOB_CLOSED';
ALTER TYPE "OrganizationActivityAction" ADD VALUE 'JOB_REOPENED';
ALTER TYPE "OrganizationActivityAction" ADD VALUE 'JOB_ARCHIVED';
ALTER TYPE "OrganizationActivityAction" ADD VALUE 'JOB_DELETED';

-- CreateTable
CREATE TABLE "jobs" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "summary" VARCHAR(500),
    "description" TEXT NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'DRAFT',
    "employmentType" "FreelancerEmploymentType" NOT NULL,
    "workArrangement" "FreelancerWorkArrangement" NOT NULL,
    "experienceLevel" "JobExperienceLevel" NOT NULL,
    "countryCode" VARCHAR(2),
    "city" VARCHAR(100),
    "location" VARCHAR(255),
    "isRemote" BOOLEAN NOT NULL DEFAULT false,
    "compensationType" "JobCompensationType" NOT NULL DEFAULT 'NEGOTIABLE',
    "minimumBudget" DECIMAL(12,2),
    "maximumBudget" DECIMAL(12,2),
    "currency" VARCHAR(3),
    "salaryPeriod" VARCHAR(20),
    "applicationDeadline" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_skills" (
    "id" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "requiredProficiency" "SkillProficiency",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_skills_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "jobs_organizationId_status_idx" ON "jobs"("organizationId", "status");

-- CreateIndex
CREATE INDEX "jobs_status_publishedAt_idx" ON "jobs"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "jobs_employmentType_idx" ON "jobs"("employmentType");

-- CreateIndex
CREATE INDEX "jobs_workArrangement_idx" ON "jobs"("workArrangement");

-- CreateIndex
CREATE INDEX "jobs_experienceLevel_idx" ON "jobs"("experienceLevel");

-- CreateIndex
CREATE INDEX "jobs_countryCode_city_idx" ON "jobs"("countryCode", "city");

-- CreateIndex
CREATE INDEX "jobs_applicationDeadline_idx" ON "jobs"("applicationDeadline");

-- CreateIndex
CREATE INDEX "jobs_createdById_idx" ON "jobs"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "jobs_organizationId_slug_key" ON "jobs"("organizationId", "slug");

-- CreateIndex
CREATE INDEX "job_skills_name_idx" ON "job_skills"("name");

-- CreateIndex
CREATE UNIQUE INDEX "job_skills_jobId_name_key" ON "job_skills"("jobId", "name");

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_skills" ADD CONSTRAINT "job_skills_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
