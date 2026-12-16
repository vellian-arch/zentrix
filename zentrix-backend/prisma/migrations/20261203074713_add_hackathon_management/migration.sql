-- CreateEnum
CREATE TYPE "HackathonStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'REGISTRATION_CLOSED', 'IN_PROGRESS', 'JUDGING', 'COMPLETED', 'CANCELLED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "HackathonParticipationType" AS ENUM ('INDIVIDUAL', 'TEAM');

-- CreateEnum
CREATE TYPE "HackathonRegistrationStatus" AS ENUM ('REGISTERED', 'CONFIRMED', 'WAITLISTED', 'WITHDRAWN', 'DISQUALIFIED');

-- CreateEnum
CREATE TYPE "HackathonTeamMemberRole" AS ENUM ('LEADER', 'MEMBER');

-- CreateEnum
CREATE TYPE "HackathonTeamMemberStatus" AS ENUM ('INVITED', 'ACTIVE', 'LEFT', 'REMOVED');

-- CreateEnum
CREATE TYPE "HackathonSubmissionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'DISQUALIFIED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "HackathonJudgeStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED', 'REMOVED');

-- CreateEnum
CREATE TYPE "HackathonScoreStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'LOCKED');

-- CreateTable
CREATE TABLE "hackathons" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "rules" TEXT,
    "bannerUrl" VARCHAR(500),
    "status" "HackathonStatus" NOT NULL DEFAULT 'DRAFT',
    "participationType" "HackathonParticipationType" NOT NULL DEFAULT 'INDIVIDUAL',
    "maxParticipants" INTEGER,
    "minTeamSize" INTEGER NOT NULL DEFAULT 1,
    "maxTeamSize" INTEGER NOT NULL DEFAULT 1,
    "registrationOpensAt" TIMESTAMP(3) NOT NULL,
    "registrationClosesAt" TIMESTAMP(3) NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "submissionDeadline" TIMESTAMP(3) NOT NULL,
    "prizeDescription" TEXT,
    "prizePool" DECIMAL(12,2),
    "currency" VARCHAR(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hackathons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hackathon_registrations" (
    "id" UUID NOT NULL,
    "hackathonId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" "HackathonRegistrationStatus" NOT NULL DEFAULT 'REGISTERED',
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),

    CONSTRAINT "hackathon_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hackathon_teams" (
    "id" UUID NOT NULL,
    "hackathonId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(140) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hackathon_teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hackathon_team_members" (
    "id" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "registrationId" UUID NOT NULL,
    "role" "HackathonTeamMemberRole" NOT NULL DEFAULT 'MEMBER',
    "status" "HackathonTeamMemberStatus" NOT NULL DEFAULT 'INVITED',
    "joinedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hackathon_team_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hackathon_submissions" (
    "id" UUID NOT NULL,
    "hackathonId" UUID NOT NULL,
    "registrationId" UUID,
    "teamId" UUID,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT NOT NULL,
    "demoUrl" VARCHAR(1000),
    "repositoryUrl" VARCHAR(1000),
    "presentationUrl" VARCHAR(1000),
    "status" "HackathonSubmissionStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hackathon_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hackathon_judges" (
    "id" UUID NOT NULL,
    "hackathonId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" "HackathonJudgeStatus" NOT NULL DEFAULT 'INVITED',
    "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hackathon_judges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hackathon_judging_criteria" (
    "id" UUID NOT NULL,
    "hackathonId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "weight" DECIMAL(5,2) NOT NULL,
    "maxScore" DECIMAL(8,2) NOT NULL DEFAULT 100,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hackathon_judging_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hackathon_scores" (
    "id" UUID NOT NULL,
    "judgeId" UUID NOT NULL,
    "submissionId" UUID NOT NULL,
    "criteriaId" UUID NOT NULL,
    "score" DECIMAL(8,2) NOT NULL,
    "feedback" TEXT,
    "status" "HackathonScoreStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3),
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hackathon_scores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "hackathons_slug_key" ON "hackathons"("slug");

-- CreateIndex
CREATE INDEX "hackathons_organizationId_status_idx" ON "hackathons"("organizationId", "status");

-- CreateIndex
CREATE INDEX "hackathons_status_registrationOpensAt_registrationClosesAt_idx" ON "hackathons"("status", "registrationOpensAt", "registrationClosesAt");

-- CreateIndex
CREATE INDEX "hackathons_startsAt_endsAt_idx" ON "hackathons"("startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "hackathon_registrations_hackathonId_status_idx" ON "hackathon_registrations"("hackathonId", "status");

-- CreateIndex
CREATE INDEX "hackathon_registrations_userId_registeredAt_idx" ON "hackathon_registrations"("userId", "registeredAt");

-- CreateIndex
CREATE UNIQUE INDEX "hackathon_registrations_hackathonId_userId_key" ON "hackathon_registrations"("hackathonId", "userId");

-- CreateIndex
CREATE INDEX "hackathon_teams_hackathonId_idx" ON "hackathon_teams"("hackathonId");

-- CreateIndex
CREATE UNIQUE INDEX "hackathon_teams_hackathonId_slug_key" ON "hackathon_teams"("hackathonId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "hackathon_team_members_registrationId_key" ON "hackathon_team_members"("registrationId");

-- CreateIndex
CREATE INDEX "hackathon_team_members_teamId_status_idx" ON "hackathon_team_members"("teamId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "hackathon_submissions_registrationId_key" ON "hackathon_submissions"("registrationId");

-- CreateIndex
CREATE UNIQUE INDEX "hackathon_submissions_teamId_key" ON "hackathon_submissions"("teamId");

-- CreateIndex
CREATE INDEX "hackathon_submissions_hackathonId_status_idx" ON "hackathon_submissions"("hackathonId", "status");

-- CreateIndex
CREATE INDEX "hackathon_judges_hackathonId_status_idx" ON "hackathon_judges"("hackathonId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "hackathon_judges_hackathonId_userId_key" ON "hackathon_judges"("hackathonId", "userId");

-- CreateIndex
CREATE INDEX "hackathon_judging_criteria_hackathonId_position_idx" ON "hackathon_judging_criteria"("hackathonId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "hackathon_judging_criteria_hackathonId_name_key" ON "hackathon_judging_criteria"("hackathonId", "name");

-- CreateIndex
CREATE INDEX "hackathon_scores_submissionId_status_idx" ON "hackathon_scores"("submissionId", "status");

-- CreateIndex
CREATE INDEX "hackathon_scores_judgeId_status_idx" ON "hackathon_scores"("judgeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "hackathon_scores_judgeId_submissionId_criteriaId_key" ON "hackathon_scores"("judgeId", "submissionId", "criteriaId");

-- AddForeignKey
ALTER TABLE "hackathons" ADD CONSTRAINT "hackathons_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathons" ADD CONSTRAINT "hackathons_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_registrations" ADD CONSTRAINT "hackathon_registrations_hackathonId_fkey" FOREIGN KEY ("hackathonId") REFERENCES "hackathons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_registrations" ADD CONSTRAINT "hackathon_registrations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_teams" ADD CONSTRAINT "hackathon_teams_hackathonId_fkey" FOREIGN KEY ("hackathonId") REFERENCES "hackathons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_team_members" ADD CONSTRAINT "hackathon_team_members_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "hackathon_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_team_members" ADD CONSTRAINT "hackathon_team_members_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "hackathon_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_submissions" ADD CONSTRAINT "hackathon_submissions_hackathonId_fkey" FOREIGN KEY ("hackathonId") REFERENCES "hackathons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_submissions" ADD CONSTRAINT "hackathon_submissions_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "hackathon_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_submissions" ADD CONSTRAINT "hackathon_submissions_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "hackathon_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_judges" ADD CONSTRAINT "hackathon_judges_hackathonId_fkey" FOREIGN KEY ("hackathonId") REFERENCES "hackathons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_judges" ADD CONSTRAINT "hackathon_judges_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_judging_criteria" ADD CONSTRAINT "hackathon_judging_criteria_hackathonId_fkey" FOREIGN KEY ("hackathonId") REFERENCES "hackathons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_scores" ADD CONSTRAINT "hackathon_scores_judgeId_fkey" FOREIGN KEY ("judgeId") REFERENCES "hackathon_judges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_scores" ADD CONSTRAINT "hackathon_scores_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "hackathon_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hackathon_scores" ADD CONSTRAINT "hackathon_scores_criteriaId_fkey" FOREIGN KEY ("criteriaId") REFERENCES "hackathon_judging_criteria"("id") ON DELETE CASCADE ON UPDATE CASCADE;
