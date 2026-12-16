/*
  Warnings:

  - Added the required column `freelancerGrossAmount` to the `payment_agreements` table without a default value. This is not possible if the table is not empty.
  - Added the required column `platformCommissionAmount` to the `payment_agreements` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "payment_agreements" ADD COLUMN     "freelancerGrossAmount" DECIMAL(12,2) NOT NULL,
ADD COLUMN     "freelancerPercentage" DECIMAL(5,2) NOT NULL DEFAULT 60,
ADD COLUMN     "platformCommissionAmount" DECIMAL(12,2) NOT NULL,
ADD COLUMN     "platformCommissionPercentage" DECIMAL(5,2) NOT NULL DEFAULT 40;
