-- AlterTable
ALTER TABLE "project_deliveries" ADD COLUMN     "agreedDeadline" TIMESTAMP(3),
ADD COLUMN     "companyDeadlineConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "freelancerDeadlineConfirmedAt" TIMESTAMP(3);
