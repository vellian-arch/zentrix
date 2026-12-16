-- CreateEnum
CREATE TYPE "SkillProficiency" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT');

-- CreateTable
CREATE TABLE "freelancer_skills" (
    "id" UUID NOT NULL,
    "freelancerProfileId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "proficiency" "SkillProficiency" NOT NULL DEFAULT 'INTERMEDIATE',
    "yearsOfExperience" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "freelancer_skills_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "freelancer_skills_name_idx" ON "freelancer_skills"("name");

-- CreateIndex
CREATE INDEX "freelancer_skills_proficiency_idx" ON "freelancer_skills"("proficiency");

-- CreateIndex
CREATE UNIQUE INDEX "freelancer_skills_freelancerProfileId_name_key" ON "freelancer_skills"("freelancerProfileId", "name");

-- AddForeignKey
ALTER TABLE "freelancer_skills" ADD CONSTRAINT "freelancer_skills_freelancerProfileId_fkey" FOREIGN KEY ("freelancerProfileId") REFERENCES "freelancer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
