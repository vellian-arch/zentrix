-- AlterEnum
ALTER TYPE "FreelancerVerificationStatus" ADD VALUE 'REVOKED';

-- DropForeignKey
ALTER TABLE "freelancer_verifications" DROP CONSTRAINT "freelancer_verifications_certificationId_fkey";

-- DropForeignKey
ALTER TABLE "freelancer_verifications" DROP CONSTRAINT "freelancer_verifications_educationId_fkey";

-- DropForeignKey
ALTER TABLE "freelancer_verifications" DROP CONSTRAINT "freelancer_verifications_employmentId_fkey";

-- DropForeignKey
ALTER TABLE "freelancer_verifications" DROP CONSTRAINT "freelancer_verifications_experienceId_fkey";

-- AddForeignKey
ALTER TABLE "freelancer_verifications" ADD CONSTRAINT "freelancer_verifications_employmentId_fkey" FOREIGN KEY ("employmentId") REFERENCES "freelancer_employment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_verifications" ADD CONSTRAINT "freelancer_verifications_educationId_fkey" FOREIGN KEY ("educationId") REFERENCES "freelancer_education"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_verifications" ADD CONSTRAINT "freelancer_verifications_certificationId_fkey" FOREIGN KEY ("certificationId") REFERENCES "freelancer_certifications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_verifications" ADD CONSTRAINT "freelancer_verifications_experienceId_fkey" FOREIGN KEY ("experienceId") REFERENCES "freelancer_experience_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;
