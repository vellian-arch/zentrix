-- AlterTable
ALTER TABLE "freelancer_verifications" ADD COLUMN     "certificationId" UUID,
ADD COLUMN     "educationId" UUID,
ADD COLUMN     "employmentId" UUID,
ADD COLUMN     "experienceId" UUID;

-- CreateIndex
CREATE INDEX "freelancer_verifications_employmentId_idx" ON "freelancer_verifications"("employmentId");

-- CreateIndex
CREATE INDEX "freelancer_verifications_educationId_idx" ON "freelancer_verifications"("educationId");

-- CreateIndex
CREATE INDEX "freelancer_verifications_certificationId_idx" ON "freelancer_verifications"("certificationId");

-- CreateIndex
CREATE INDEX "freelancer_verifications_experienceId_idx" ON "freelancer_verifications"("experienceId");

-- AddForeignKey
ALTER TABLE "freelancer_verifications" ADD CONSTRAINT "freelancer_verifications_employmentId_fkey" FOREIGN KEY ("employmentId") REFERENCES "freelancer_employment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_verifications" ADD CONSTRAINT "freelancer_verifications_educationId_fkey" FOREIGN KEY ("educationId") REFERENCES "freelancer_education"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_verifications" ADD CONSTRAINT "freelancer_verifications_certificationId_fkey" FOREIGN KEY ("certificationId") REFERENCES "freelancer_certifications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "freelancer_verifications" ADD CONSTRAINT "freelancer_verifications_experienceId_fkey" FOREIGN KEY ("experienceId") REFERENCES "freelancer_experience_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
