-- AlterTable
ALTER TABLE "payment_agreements" ADD COLUMN     "companyConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "freelancerConfirmedAt" TIMESTAMP(3);
